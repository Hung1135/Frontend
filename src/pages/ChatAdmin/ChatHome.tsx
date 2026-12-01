import { useEffect, useState } from 'react'
import ChatUser, { type ChatMessage } from './ChatUser'
import { loadAdminChatConversations, markAdminChatRead, saveAdminChatMessage, type LocalChatConversation } from '../../service/chatLocalStore'
import './chat-admin.css'

function formatMessageTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

export default function ChatHome() {
  const [conversations, setConversations] = useState<LocalChatConversation[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [showThreadOnMobile, setShowThreadOnMobile] = useState(false)

  useEffect(() => {
    const refresh = () => setConversations(loadAdminChatConversations())
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === 'saponi:adminChat:conversations:v1') refresh()
    }

    refresh()
    window.addEventListener('chat:inbox-updated', refresh)
    window.addEventListener('storage', refreshFromStorage)
    return () => {
      window.removeEventListener('chat:inbox-updated', refresh)
      window.removeEventListener('storage', refreshFromStorage)
    }
  }, [])

  const selectedConversation = conversations.find((item) => item.id === selectedId) ?? conversations[0]
  const visibleConversations = conversations
  const messages: ChatMessage[] = (selectedConversation?.messages ?? []).map((message) => ({
    ...message,
    time: formatMessageTime(message.time),
  }))

  function selectConversation(id: string) {
    setSelectedId(id)
    setShowThreadOnMobile(true)
    markAdminChatRead(id)
  }

  function sendMessage(text: string) {
    if (!selectedConversation) return
    saveAdminChatMessage({ id: selectedConversation.id, name: selectedConversation.name }, text, 'admin')
  }

  return (
    <main className="chat-admin-page">
      <section className={`chat-admin-shell${showThreadOnMobile ? ' mobile-thread-active' : ''}`} aria-label="Quản lý tin nhắn">
        <aside className="chat-inbox">
          <div className="conversation-list">
            {visibleConversations.map((conversation) => (
              <button type="button" key={conversation.id} className={`conversation-row${selectedConversation?.id === conversation.id ? ' is-selected' : ''}`} onClick={() => selectConversation(conversation.id)}>
                <span className={`avatar avatar-${conversation.color}`}>{conversation.initials}</span>
                <span className="conversation-copy"><span className="conversation-name">{conversation.name}</span><span className="conversation-preview">{conversation.preview}</span></span>
                <span className="conversation-meta"><time>{formatMessageTime(conversation.time)}</time>{conversation.unread ? <b className="unread-count">{conversation.unread}</b> : null}</span>
              </button>
            ))}
            {visibleConversations.length === 0 && <p className="empty-search">Chưa có khách hàng nhắn tin.</p>}
          </div>
        </aside>
        <ChatUser conversation={selectedConversation} messages={messages} onSend={sendMessage} onBack={() => setShowThreadOnMobile(false)} />
      </section>
    </main>
  )
}
