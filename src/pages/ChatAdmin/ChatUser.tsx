import { useState, type FormEvent, type KeyboardEvent } from 'react'

export type ChatConversation = {
  id: string
  name: string
  initials: string
  color: string
  preview: string
  time: string
  unread?: number
  online?: boolean
}

export type ChatMessage = { id: string; from: 'customer' | 'admin'; text: string; time: string }

type ChatUserProps = {
  conversation?: ChatConversation
  messages: ChatMessage[]
  onSend: (text: string) => void
  onBack?: () => void
}

export default function ChatUser({ conversation, messages, onSend, onBack }: ChatUserProps) {
  const [draft, setDraft] = useState('')

  function submitMessage(event?: FormEvent) {
    event?.preventDefault()
    if (!draft.trim()) return
    onSend(draft)
    setDraft('')
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submitMessage()
    }
  }

  if (!conversation) {
    return (
      <section className="chat-thread chat-thread-empty">
        <span className="empty-chat-icon">✉</span>
        <h2>Chọn một cuộc trò chuyện</h2>
        <p>Tin nhắn với khách hàng sẽ hiển thị ở đây.</p>
      </section>
    )
  }

  return (
    <section className="chat-thread" aria-label={`Trò chuyện với ${conversation.name}`}>
      <header className="thread-header">
        <button type="button" className="mobile-back" aria-label="Quay lại danh sách" onClick={onBack}>‹</button>
        <span className={`avatar avatar-${conversation.color}`}>{conversation.initials}{conversation.online && <i />}</span>
        <div className="thread-person">
          <h2>{conversation.name}</h2>
        </div>
      </header>
      <div className="message-list" aria-live="polite">
        {messages.map((message, index) => {
          const mine = message.from === 'admin'
          const previous = messages[index - 1]
          const showAvatar = !mine && (!previous || previous.from !== message.from)
          return <div className={`message-line${mine ? ' message-mine' : ''}`} key={message.id}>
            {!mine && (showAvatar ? <span className={`avatar message-avatar avatar-${conversation.color}`}>{conversation.initials}</span> : <span className="message-avatar-spacer" />)}
            <div className="message-content"><p className="message-bubble">{message.text}</p><time>{message.time}</time></div>
          </div>
        })}
      </div>
      <form className="message-composer" onSubmit={submitMessage}>
        <div className="composer-input-row">
          <input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onComposerKeyDown} placeholder="Nhập tin nhắn của bạn..." aria-label="Nội dung tin nhắn" />
          <button className="send-button" type="submit" aria-label="Gửi tin nhắn" disabled={!draft.trim()}>➤</button>
          </div>
      </form>
    </section>
  )
}
