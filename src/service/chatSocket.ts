const WS_URL = 'wss://chat.longapp.io.vn/chat/chat'
const STORAGE_KEY = 'chat_session_auth'
const TWO_HOURS_MS = 2 * 60 * 60 * 1000
const MAX_RETRY_DELAY = 30_000
const CONNECT_TIMEOUT_MS = 10_000

type StoredSession = {
  user: string
  code: string
  firstDisconnectAt: number | null
}

type SocketResponse = {
  event?: string
  status?: 'success' | 'error' | string
  data?: { RE_LOGIN_CODE?: string; [key: string]: unknown }
  mes?: string
}

type ChatCredentials = { user: string; pass: string }

let socket: WebSocket | null = null
let connecting: Promise<WebSocket> | null = null
let retryCount = 0
let retryTimer: number | null = null
let isManualClose = false

export function saveChatSession(user: string, code: string) {
  const session: StoredSession = { user, code, firstDisconnectAt: null }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

function getChatSession(): StoredSession | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null

  try {
    const session: unknown = JSON.parse(raw)
    if (
      typeof session === 'object' && session !== null &&
      'user' in session && typeof session.user === 'string' &&
      'code' in session && typeof session.code === 'string'
    ) {
      const firstDisconnectAt = 'firstDisconnectAt' in session && typeof session.firstDisconnectAt === 'number'
        ? session.firstDisconnectAt
        : null
      return { user: session.user, code: session.code, firstDisconnectAt }
    }
  } catch {
    return null
  }

  return null
}

export function clearChatSession() {
  localStorage.removeItem(STORAGE_KEY)
}

export function hasChatSession() {
  const session = getChatSession()
  return Boolean(session?.user && session.code)
}

export function getOpenChatSocket() {
  return socket?.readyState === WebSocket.OPEN ? socket : null
}

export function disconnectChatSocket() {
  isManualClose = true
  clearChatSession()

  if (retryTimer !== null) {
    window.clearTimeout(retryTimer)
    retryTimer = null
  }
  retryCount = 0

  const currentSocket = socket
  socket = null
  if (currentSocket && (currentSocket.readyState === WebSocket.OPEN || currentSocket.readyState === WebSocket.CONNECTING)) {
    currentSocket.close()
  }
}

export function connectChatSocket(): Promise<WebSocket> {
  isManualClose = false

  if (socket?.readyState === WebSocket.OPEN) return Promise.resolve(socket)
  if (connecting) return connecting

  const connection = new WebSocket(WS_URL)
  socket = connection

  connection.addEventListener('message', (event: MessageEvent<string>) => {
    let response: SocketResponse
    try {
      response = JSON.parse(event.data) as SocketResponse
    } catch (error) {
      console.error('Error parsing WebSocket message:', error)
      return
    }

    if (response.event === 'RE_LOGIN') handleReLoginResponse(response)
    window.dispatchEvent(new CustomEvent('chat:socket-message', { detail: response }))
  })

  connection.addEventListener('close', () => {
    if (socket === connection) socket = null
    if (!isManualClose) scheduleReconnect()
  })

  const pendingConnection = new Promise<WebSocket>((resolve, reject) => {
    const timer = window.setTimeout(() => fail('Kết nối quá lâu, hãy thử lại.'), CONNECT_TIMEOUT_MS)

    function cleanup() {
      window.clearTimeout(timer)
      connection.removeEventListener('open', handleOpen)
      connection.removeEventListener('error', handleError)
      connection.removeEventListener('close', handleClose)
    }

    function fail(message: string) {
      cleanup()
      if (socket === connection) socket = null
      connection.close()
      reject(new Error(message))
    }

    function handleOpen() {
      cleanup()
      retryCount = 0
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer)
        retryTimer = null
      }

      const session = getChatSession()
      if (session?.user && session.code) {
        if (session.firstDisconnectAt && Date.now() - session.firstDisconnectAt > TWO_HOURS_MS) {
          handleSessionExpired('Phiên đăng nhập đã quá 2 tiếng.')
        } else {
          sendReLoginRequest(connection, session.user, session.code)
        }
      }
      resolve(connection)
    }

    function handleError() {
      fail('Không kết nối được')
    }

    function handleClose() {
      fail('Kết nối bị đóng')
    }

    connection.addEventListener('open', handleOpen)
    connection.addEventListener('error', handleError)
    connection.addEventListener('close', handleClose)
  })

  connecting = pendingConnection.finally(() => {
    connecting = null
  })
  return connecting
}

const identityPromises = new Map<string, Promise<ChatCredentials>>()

function chatCredentialsFor(userId: string) {
  const key = `saponi:chat:credentials:${encodeURIComponent(userId)}`
  const saved = localStorage.getItem(key)
  if (saved) {
    try {
      const credentials = JSON.parse(saved) as ChatCredentials
      if (credentials.user && credentials.pass) return credentials
    } catch {
      localStorage.removeItem(key)
    }
  }

  const normalizedId = userId.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '')
  const credentials = {
    user: `saponi_${normalizedId || crypto.randomUUID().replaceAll('-', '')}`,
    pass: crypto.randomUUID(),
  }
  localStorage.setItem(key, JSON.stringify(credentials))
  return credentials
}

export async function ensureChatIdentity(userId: string) {
  const existing = identityPromises.get(userId)
  if (existing) return existing

  const pending = (async () => {
    const credentials = chatCredentialsFor(userId)
    const currentSession = getChatSession()
    if (currentSession?.user !== credentials.user) disconnectChatSocket()

    const connection = await connectChatSocket()
    if (currentSession?.user === credentials.user && hasChatSession()) return credentials

    let login = await requestChatEvent(connection, 'LOGIN', { user: credentials.user, pass: credentials.pass })
    if (login.status !== 'success') {
      const registration = await requestChatEvent(connection, 'REGISTER', { user: credentials.user, pass: credentials.pass })
      if (registration.status !== 'success') {
        throw new Error(registration.mes || login.mes || 'Không thể đăng ký tài khoản chat.')
      }
      login = await requestChatEvent(connection, 'LOGIN', { user: credentials.user, pass: credentials.pass })
    }

    if (login.status !== 'success' || !login.data?.RE_LOGIN_CODE) {
      throw new Error(login.mes || 'Không thể đăng nhập tài khoản chat.')
    }
    saveChatSession(credentials.user, login.data.RE_LOGIN_CODE)
    return credentials
  })()

  identityPromises.set(userId, pending)
  try {
    return await pending
  } finally {
    identityPromises.delete(userId)
  }
}

export async function sendPrivateChatMessage(to: string, text: string) {
  const connection = await connectChatSocket()
  if (connection.readyState !== WebSocket.OPEN) throw new Error('Kết nối chat hiện không mở.')
  connection.send(JSON.stringify({
    action: 'onchat',
    data: { event: 'SEND_CHAT', data: { type: 'people', to, mes: text } },
  }))
}

function requestChatEvent(connection: WebSocket, event: string, data: Record<string, string>, responseEvent = event): Promise<SocketResponse> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(new Error(`Hết thời gian chờ ${event}.`)), CONNECT_TIMEOUT_MS)

    function cleanup() {
      window.clearTimeout(timeout)
      connection.removeEventListener('message', handleMessage)
    }

    function finish(error?: Error, response?: SocketResponse) {
      cleanup()
      if (error) reject(error)
      else if (response) resolve(response)
    }

    function handleMessage(message: MessageEvent<string>) {
      try {
        const response = JSON.parse(message.data) as SocketResponse
        if (response.event === responseEvent) finish(undefined, response)
      } catch {
        // The shared socket listener handles malformed server messages.
      }
    }

    if (connection.readyState !== WebSocket.OPEN) {
      finish(new Error('Kết nối chat hiện không mở.'))
      return
    }

    connection.addEventListener('message', handleMessage)
    connection.send(JSON.stringify({ action: 'onchat', data: { event, data } }))
  })
}

function sendReLoginRequest(connection: WebSocket, user: string, code: string) {
  connection.send(JSON.stringify({
    action: 'onchat',
    data: { event: 'RE_LOGIN', data: { user, code } },
  }))
}

function handleReLoginResponse(response: SocketResponse) {
  if (response.status === 'success' && response.data?.RE_LOGIN_CODE) {
    const currentSession = getChatSession()
    if (!currentSession) return

    saveChatSession(currentSession.user, response.data.RE_LOGIN_CODE)
    window.dispatchEvent(new CustomEvent('chat:relogin-success', {
      detail: { user: currentSession.user, reLoginCode: response.data.RE_LOGIN_CODE },
    }))
    return
  }

  if (response.status === 'error') {
    handleSessionExpired(response.mes || 'Re-Login error, session expired!')
  }
}

function handleSessionExpired(reason: string) {
  isManualClose = true
  clearChatSession()

  if (retryTimer !== null) {
    window.clearTimeout(retryTimer)
    retryTimer = null
  }

  const currentSocket = socket
  socket = null
  if (currentSocket && currentSocket.readyState !== WebSocket.CLOSED) currentSocket.close()

  window.dispatchEvent(new CustomEvent('chat:session-expired', { detail: { message: reason } }))
}

function scheduleReconnect() {
  if (retryTimer !== null) return

  const session = getChatSession()
  if (!session) return

  if (!session.firstDisconnectAt) {
    session.firstDisconnectAt = Date.now()
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  }

  if (Date.now() - session.firstDisconnectAt > TWO_HOURS_MS) {
    handleSessionExpired('Quá 2 tiếng mất kết nối.')
    return
  }

  const delay = Math.min(1_000 * 2 ** retryCount, MAX_RETRY_DELAY)
  retryCount += 1
  retryTimer = window.setTimeout(() => {
    retryTimer = null
    connectChatSocket().catch(() => undefined)
  }, delay)
}


window.addEventListener('online', () => {
  if (getChatSession() && !isManualClose) {
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer)
      retryTimer = null
    }
    connectChatSocket().catch(() => undefined)
  }
})
