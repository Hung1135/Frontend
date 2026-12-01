export type LocalChatMessage = {
  id: string
  from: 'customer' | 'admin'
  text: string
  time: string
}

export type LocalChatConversation = {
  id: string
  name: string
  initials: string
  color: string
  preview: string
  time: string
  unread: number
  messages: LocalChatMessage[]
}

const STORAGE_KEY = 'saponi:adminChat:conversations:v1'
const COLORS = ['rose', 'blue', 'gold', 'green', 'lavender', 'peach']

function readConversations(): LocalChatConversation[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(value) ? value as LocalChatConversation[] : []
  } catch {
    return []
  }
}

function notifyUpdated() {
  window.dispatchEvent(new Event('chat:inbox-updated'))
}

export function loadAdminChatConversations() {
  return readConversations().sort((a, b) => Date.parse(b.time) - Date.parse(a.time))
}

export function saveAdminChatMessage(user: { id: string; name: string }, text: string, from: LocalChatMessage['from']) {
  const content = text.trim()
  if (!content) return

  const conversations = readConversations()
  const index = conversations.findIndex((conversation) => conversation.id === user.id)
  const previous = index >= 0 ? conversations[index] : null
  const now = new Date()
  const message: LocalChatMessage = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    from,
    text: content,
    time: now.toISOString(),
  }
  const name = user.name || user.id
  const conversation: LocalChatConversation = {
    id: user.id,
    name,
    initials: name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase(),
    color: previous?.color ?? COLORS[Math.abs([...user.id].reduce((sum, character) => sum + character.charCodeAt(0), 0)) % COLORS.length],
    preview: content,
    time: now.toISOString(),
    unread: from === 'customer' ? (previous?.unread ?? 0) + 1 : previous?.unread ?? 0,
    messages: [...(previous?.messages ?? []), message],
  }

  if (index >= 0) conversations[index] = conversation
  else conversations.push(conversation)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations))
  notifyUpdated()
}

export function markAdminChatRead(userId: string) {
  const conversations = readConversations()
  const conversation = conversations.find((item) => item.id === userId)
  if (!conversation || conversation.unread === 0) return
  conversation.unread = 0
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations))
  notifyUpdated()
}

export function getAdminChatDisplayName(userId: string) {
  return readConversations().find((conversation) => conversation.id === userId)?.name ?? userId
}
