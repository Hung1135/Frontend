import { useMemo, useState } from 'react'
import ChatUser, { type ChatConversation, type ChatMessage } from './ChatUser'
import './chat-admin.css'

const initialConversations: ChatConversation[] = [
  { id: '1', name: 'Nguyễn Minh Anh', initials: 'MA', color: 'rose', preview: 'Shop tư vấn giúp mình loại xà phòng cho da nhạy cảm nhé', time: '10:42', unread: 2, online: true },
  { id: '2', name: 'Trần Hoàng Nam', initials: 'HN', color: 'blue', preview: 'Mình đã nhận được hàng rồi, cảm ơn shop!', time: '10:18', online: true },
  { id: '3', name: 'Lê Thu Hà', initials: 'TH', color: 'gold', preview: 'Sản phẩm này có dùng được cho bé không ạ?', time: '09:56', unread: 1 },
  { id: '4', name: 'Phạm Quốc Bảo', initials: 'QB', color: 'green', preview: 'Cho mình xin thông tin về đơn hàng #SP2408', time: 'Hôm qua' },
  { id: '5', name: 'Võ Ngọc Linh', initials: 'NL', color: 'lavender', preview: 'Dạ vâng, mình sẽ đặt hàng hôm nay ạ', time: 'Hôm qua' },
  { id: '6', name: 'Đặng Hải Yến', initials: 'HY', color: 'peach', preview: 'Shop có chương trình ưu đãi nào không?', time: 'T2' },
]

const sampleMessages: Record<string, ChatMessage[]> = {
  '1': [
    { id: 'm1', from: 'customer', text: 'Chào shop, mình đang tìm xà phòng dịu nhẹ cho da nhạy cảm ạ.', time: '10:35' },
    { id: 'm2', from: 'admin', text: 'Chào bạn Minh Anh 🌿 Saponi có dòng xà phòng yến mạch rất dịu nhẹ, phù hợp với da nhạy cảm đó ạ.', time: '10:37' },
    { id: 'm3', from: 'customer', text: 'Sản phẩm có hương liệu không shop?', time: '10:40' },
    { id: 'm4', from: 'customer', text: 'Shop tư vấn giúp mình loại xà phòng cho da nhạy cảm nhé', time: '10:42' },
  ],
  '2': [
    { id: 'm1', from: 'customer', text: 'Mình đã nhận được hàng rồi, đóng gói rất cẩn thận.', time: '10:12' },
    { id: 'm2', from: 'admin', text: 'Saponi cảm ơn bạn Nam đã ủng hộ! Chúc bạn có trải nghiệm thật dễ chịu nhé 💚', time: '10:15' },
    { id: 'm3', from: 'customer', text: 'Mình đã nhận được hàng rồi, cảm ơn shop!', time: '10:18' },
  ],
  '3': [
    { id: 'm1', from: 'customer', text: 'Sản phẩm này có dùng được cho bé không ạ?', time: '09:56' },
  ],
}

export default function ChatHome() {
  const [conversations, setConversations] = useState(initialConversations)
  const [selectedId, setSelectedId] = useState(initialConversations[0].id)
  const [showThreadOnMobile, setShowThreadOnMobile] = useState(false)
  const [search, setSearch] = useState('')
  const [messagesByConversation, setMessagesByConversation] = useState(sampleMessages)
  const selectedConversation = conversations.find((item) => item.id === selectedId) ?? conversations[0]
  const visibleConversations = useMemo(
    () => conversations.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase())),
    [conversations, search],
  )

  function selectConversation(id: string) {
    setSelectedId(id)
    setShowThreadOnMobile(true)
    setConversations((items) => items.map((item) => item.id === id ? { ...item, unread: 0 } : item))
  }

  function sendMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed || !selectedConversation) return
    const message: ChatMessage = { id: `${Date.now()}`, from: 'admin', text: trimmed, time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) }
    setMessagesByConversation((items) => ({ ...items, [selectedId]: [...(items[selectedId] ?? []), message] }))
    setConversations((items) => items.map((item) => item.id === selectedId ? { ...item, preview: trimmed, time: 'Vừa xong' } : item))
  }

  return (
    <main className="chat-admin-page">
      <section className={`chat-admin-shell${showThreadOnMobile ? ' mobile-thread-active' : ''}`} aria-label="Quản lý tin nhắn">
        <aside className="chat-inbox">
          <div className="conversation-list">
            {visibleConversations.map((conversation) => (
              <button type="button" key={conversation.id} className={`conversation-row${selectedId === conversation.id ? ' is-selected' : ''}`} onClick={() => selectConversation(conversation.id)}>
                <span className={`avatar avatar-${conversation.color}`}>{conversation.initials}{conversation.online && <i />}</span>
                <span className="conversation-copy"><span className="conversation-name">{conversation.name}</span><span className="conversation-preview">{conversation.preview}</span></span>
                <span className="conversation-meta"><time>{conversation.time}</time>{conversation.unread ? <b className="unread-count">{conversation.unread}</b> : null}</span>
              </button>
            ))}
            {visibleConversations.length === 0 && <p className="empty-search">Không tìm thấy cuộc trò chuyện.</p>}
          </div>
      
        </aside>
        <ChatUser conversation={selectedConversation} messages={messagesByConversation[selectedId] ?? []} onSend={sendMessage} onBack={() => setShowThreadOnMobile(false)} />
      </section>
    </main>
  )
}
