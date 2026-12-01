import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { faComment } from '@fortawesome/free-regular-svg-icons/faComment'
import { faLeaf } from '@fortawesome/free-solid-svg-icons/faLeaf'
import { faMinus } from '@fortawesome/free-solid-svg-icons/faMinus'
import { faChevronUp } from '@fortawesome/free-solid-svg-icons/faChevronUp'
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark'
import { faRotateRight } from '@fortawesome/free-solid-svg-icons/faRotateRight'
import Icon from './Icon'
import ChatboxMessages from './ChatboxMessages'
import type { ChatMessage } from './ChatboxMessages'
import ChatboxInput from './ChatboxInput'
import { layNguoiDungHienTai } from '../api/authApi'
import { disconnectChatSocket, ensureChatIdentity, sendPrivateChatMessage } from '../service/chatSocket'
import { loadAdminChatConversations, saveAdminChatMessage } from '../service/chatLocalStore'
import './Chatbox.css'

function welcomeMessage(): ChatMessage {
  return {
    id: 'welcome',
    sender: 'bot',
    text: 'Chào bạn! Nếu có thắc mắc về sản phẩm, hãy nhắn cho Saponi nhé. Mình sẽ cố gắng trả lời nhanh nhất có thể.',
    createdAt: new Date().toISOString(),
  }
}

export default function Chatbox() {
  const [currentUser, setCurrentUser] = useState(layNguoiDungHienTai)
  const [chatUsername, setChatUsername] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [showTip, setShowTip] = useState(true)
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage()])
  const [draft, setDraft] = useState('')
  const launcherRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    const syncUser = () => setCurrentUser(layNguoiDungHienTai())
    window.addEventListener('auth-change', syncUser)
    window.addEventListener('storage', syncUser)
    return () => {
      window.removeEventListener('auth-change', syncUser)
      window.removeEventListener('storage', syncUser)
    }
  }, [])

  useEffect(() => {
    let isCurrent = true
    if (!currentUser) {
      setChatUsername('')
      setMessages([welcomeMessage()])
      disconnectChatSocket()
      return () => { isCurrent = false }
    }

    ensureChatIdentity(currentUser.id).then((credentials) => {
      if (!isCurrent) return
      setChatUsername(credentials.user)
      const conversation = loadAdminChatConversations().find((item) => item.id === credentials.user)
      if (conversation) {
        setMessages([
          welcomeMessage(),
          ...conversation.messages.map((message) => ({
            id: message.id,
            sender: message.from === 'admin' ? 'bot' as const : 'user' as const,
            text: message.text,
            createdAt: message.time,
          })),
        ])
      }
    }).catch((error: unknown) => {
      if (!isCurrent) return
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(),
        sender: 'bot',
        text: error instanceof Error ? error.message : 'Không thể kết nối chat lúc này.',
        createdAt: new Date().toISOString(),
      }])
    })

    return () => { isCurrent = false }
  }, [currentUser?.id])

  useEffect(() => {
    if (!currentUser || !chatUsername) return
    const activeUser = currentUser

    function syncStoredConversation() {
      const conversation = loadAdminChatConversations().find((item) => item.id === chatUsername)
      if (!conversation) return
      setMessages([
        welcomeMessage(),
        ...conversation.messages.map((message) => ({
          id: message.id,
          sender: message.from === 'admin' ? 'bot' as const : 'user' as const,
          text: message.text,
          createdAt: message.time,
        })),
      ])
    }

    function receiveAdminMessage(event: Event) {
      const response = (event as CustomEvent<{ event?: string; status?: string; data?: { name?: string; to?: string; mes?: string } }>).detail
      if (response?.event !== 'SEND_CHAT' || response.status !== 'success' || response.data?.name !== 'adminChat' || response.data.to !== chatUsername || !response.data.mes) return

      saveAdminChatMessage({ id: chatUsername, name: activeUser.hoTen }, response.data.mes, 'admin')
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(),
        sender: 'bot',
        text: response.data!.mes!,
        createdAt: new Date().toISOString(),
      }])
    }

    window.addEventListener('chat:socket-message', receiveAdminMessage)
    const syncFromOtherTab = (event: StorageEvent) => {
      if (event.key === 'saponi:adminChat:conversations:v1') syncStoredConversation()
    }
    window.addEventListener('storage', syncFromOtherTab)
    return () => {
      window.removeEventListener('chat:socket-message', receiveAdminMessage)
      window.removeEventListener('storage', syncFromOtherTab)
    }
  }, [currentUser, chatUsername])

  useEffect(() => {
    if (!isOpen && wasOpen.current) launcherRef.current?.focus({ preventScroll: true })
    wasOpen.current = isOpen
  }, [isOpen])

  function openChat() {
    setIsOpen(true)
    setShowTip(false)
  }

  function closeChat() {
    setIsOpen(false)
    setIsMinimized(false)
  }

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && isOpen) {
      event.stopPropagation()
      closeChat()
    }
  }

  async function sendMessage(text: string) {
    const content = text.trim().slice(0, 500)
    if (!content) return

    if (!currentUser) {
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(), sender: 'bot', text: 'Vui lòng đăng nhập để nhắn tin riêng với Saponi.', createdAt: new Date().toISOString(),
      }])
      return
    }

    try {
      const identity = await ensureChatIdentity(currentUser.id)
      await sendPrivateChatMessage('adminChat', content)
      saveAdminChatMessage({ id: identity.user, name: currentUser.hoTen }, content, 'customer')
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(), sender: 'user', text: content, createdAt: new Date().toISOString(),
      }])
    } catch (error) {
      setMessages((previous) => [...previous, {
        id: crypto.randomUUID(), sender: 'bot', text: error instanceof Error ? error.message : 'Không gửi được tin nhắn. Vui lòng thử lại.', createdAt: new Date().toISOString(),
      }])
    }
  }

  function clearChat() {
    setMessages([welcomeMessage()])
    setDraft('')
  }

  return (
    <div className="chatbox" onKeyDown={closeOnEscape}>
      {isOpen ? (
        <section id="chatbox-window" className={'chatbox-window' + (isMinimized ? ' minimized' : '')} aria-labelledby="chatbox-heading">
          <div className="chatbox-header">
            <span className="chatbox-avatar"><Icon icon={faLeaf} /></span>
            <div className="chatbox-heading">
              <h2 id="chatbox-heading">Tư vấn Saponi</h2>
              <p>Xà phòng thiên nhiên, dịu lành mỗi ngày</p>
            </div>
            <div className="chatbox-actions">
              {!isMinimized && (
                <button type="button" aria-label="Làm mới cuộc trò chuyện" onClick={clearChat}>
                  <Icon icon={faRotateRight} />
                </button>
              )}
              <button type="button" aria-label={isMinimized ? 'Mở rộng chat' : 'Thu nhỏ chat'} aria-expanded={!isMinimized} onClick={() => setIsMinimized(!isMinimized)}>
                <Icon icon={isMinimized ? faChevronUp : faMinus} />
              </button>
              <button type="button" aria-label="Đóng chat" onClick={closeChat}>
                <Icon icon={faXmark} />
              </button>
            </div>
          </div>
          {!isMinimized && (
            <>
              <ChatboxMessages messages={messages} />
              <ChatboxInput value={draft} onChange={setDraft} onSend={sendMessage} />
            </>
          )}
        </section>
      ) : (
        <>
          {showTip && (
            <div className="chatbox-tip">
              <span>Bạn cần tư vấn chọn xà phòng? Nhắn cho Saponi nhé!</span>
              <button type="button" aria-label="Đóng gợi ý trò chuyện" onClick={() => setShowTip(false)}>
                <Icon icon={faXmark} />
              </button>
            </div>
          )}
          <button ref={launcherRef} className="chatbox-toggle" type="button" aria-label="Mở chat tư vấn Saponi" onClick={openChat}>
            <Icon icon={faComment} />
          </button>
        </>
      )}
    </div>
  )
}
