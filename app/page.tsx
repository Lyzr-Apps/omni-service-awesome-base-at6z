'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import {
  getDocuments,
  uploadAndTrainDocument,
  deleteDocuments,
  crawlWebsite,
  useRAGKnowledgeBase,
  validateFile,
  SUPPORTED_FILE_TYPES,
} from '@/lib/ragKnowledgeBase'
import type { RAGDocument } from '@/lib/ragKnowledgeBase'
import {
  RiDashboardLine,
  RiChat3Line,
  RiPhoneLine,
  RiAlertLine,
  RiDatabase2Line,
  RiMessage2Line,
  RiTimeLine,
  RiTimerLine,
  RiSendPlaneFill,
  RiSearchLine,
  RiMicLine,
  RiMicOffLine,
  RiPhoneFill,
  RiCloseLine,
  RiCheckLine,
  RiDeleteBinLine,
  RiUploadCloud2Line,
  RiFileLine,
  RiGlobalLine,
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiHeadphoneLine,
  RiSettings3Line,
  RiFilterLine,
  RiLoader4Line,
  RiVolumeUpLine,
  RiVolumeMuteLine,
  RiStopCircleLine,
  RiPlayCircleLine,
  RiInformationLine,
  RiRefreshLine,
  RiUser3Line,
  RiRobot2Line,
  RiFileTextLine,
  RiErrorWarningLine,
  RiCheckboxCircleLine,
  RiToggleLine,
  RiToggleFill,
} from 'react-icons/ri'

// ========== CONSTANTS ==========
const CHAT_AGENT_ID = '69995baca63b170a3b816fce'
const VOICE_AGENT_ID = '69995bacdb37e68c87a52dd0'
const RAG_ID = '69995b8ee12ce168202fcf07'

// ========== THEME ==========
const THEME_VARS: React.CSSProperties & Record<string, string> = {
  '--background': '160 30% 4%',
  '--foreground': '160 20% 95%',
  '--card': '160 30% 6%',
  '--card-foreground': '160 20% 95%',
  '--popover': '160 30% 9%',
  '--popover-foreground': '160 20% 95%',
  '--primary': '160 20% 95%',
  '--primary-foreground': '160 30% 10%',
  '--secondary': '160 25% 12%',
  '--secondary-foreground': '160 20% 95%',
  '--accent': '160 70% 40%',
  '--accent-foreground': '160 20% 98%',
  '--destructive': '0 63% 31%',
  '--muted': '160 22% 15%',
  '--muted-foreground': '160 15% 60%',
  '--border': '160 22% 15%',
  '--input': '160 22% 20%',
  '--ring': '160 70% 40%',
  '--sidebar-bg': '160 30% 5%',
  '--sidebar-fg': '160 20% 95%',
  '--sidebar-border': '160 22% 12%',
  '--sidebar-primary': '160 70% 40%',
  '--sidebar-accent': '160 22% 12%',
} as any

// ========== TYPES ==========
type Screen = 'dashboard' | 'chat' | 'voice' | 'escalations' | 'knowledge'
type ConversationChannel = 'chat' | 'voice'
type ConversationStatus = 'active' | 'resolved' | 'escalated'
type CallStatus = 'idle' | 'connecting' | 'active' | 'ended'

interface ChatMessage {
  id: string
  role: 'customer' | 'agent'
  text: string
  timestamp: string
}

interface Conversation {
  id: string
  customerName: string
  channel: ConversationChannel
  status: ConversationStatus
  lastMessage: string
  timestamp: string
  messages: ChatMessage[]
  escalationReason?: string
  escalationSummary?: string
  sessionId: string
}

interface VoiceTranscript {
  role: 'user' | 'assistant'
  text: string
  timestamp: string
}

// ========== HELPER: generate ID ==========
function genId() {
  return Math.random().toString(36).substring(2, 11)
}

// ========== MARKDOWN RENDERER ==========
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ========== MOCK DATA ==========
function createMockConversations(): Conversation[] {
  return [
    {
      id: genId(),
      customerName: 'Sarah Mitchell',
      channel: 'chat',
      status: 'active',
      lastMessage: 'I need help tracking my order #8847...',
      timestamp: '2 min ago',
      sessionId: 'sess_' + genId(),
      messages: [
        { id: genId(), role: 'customer', text: 'Hi, I placed an order last week and I need to track it. My order number is #8847.', timestamp: '3 min ago' },
        { id: genId(), role: 'agent', text: 'Hello Sarah! I would be happy to help you track your order. Let me look up order #8847 for you right away.', timestamp: '2 min ago' },
      ],
    },
    {
      id: genId(),
      customerName: 'James Rodriguez',
      channel: 'voice',
      status: 'resolved',
      lastMessage: 'Thank you, that resolved my billing issue.',
      timestamp: '15 min ago',
      sessionId: 'sess_' + genId(),
      messages: [
        { id: genId(), role: 'customer', text: 'I was charged twice for my subscription this month.', timestamp: '20 min ago' },
        { id: genId(), role: 'agent', text: 'I can see the duplicate charge on your account. I have initiated a refund for the extra payment. You should see it within 3-5 business days.', timestamp: '18 min ago' },
        { id: genId(), role: 'customer', text: 'Thank you, that resolved my billing issue.', timestamp: '15 min ago' },
      ],
    },
    {
      id: genId(),
      customerName: 'Emily Chen',
      channel: 'chat',
      status: 'escalated',
      lastMessage: 'I want to close my account entirely.',
      timestamp: '28 min ago',
      sessionId: 'sess_' + genId(),
      messages: [
        { id: genId(), role: 'customer', text: 'I want to close my account entirely. This is unacceptable service.', timestamp: '30 min ago' },
        { id: genId(), role: 'agent', text: 'I understand your frustration, Emily. I am connecting you with a senior representative who can assist you with your account closure request.', timestamp: '28 min ago' },
      ],
      escalationReason: 'Account closure request',
      escalationSummary: 'Customer requesting full account closure due to dissatisfaction with service. Has been a member for 2 years. Previous billing disputes on record.',
    },
    {
      id: genId(),
      customerName: 'Michael Torres',
      channel: 'voice',
      status: 'active',
      lastMessage: 'Can you explain the premium plan features?',
      timestamp: '5 min ago',
      sessionId: 'sess_' + genId(),
      messages: [
        { id: genId(), role: 'customer', text: 'Can you explain the premium plan features?', timestamp: '5 min ago' },
      ],
    },
    {
      id: genId(),
      customerName: 'Amanda Foster',
      channel: 'chat',
      status: 'resolved',
      lastMessage: 'Got it, thanks for the quick help!',
      timestamp: '1 hr ago',
      sessionId: 'sess_' + genId(),
      messages: [
        { id: genId(), role: 'customer', text: 'How do I update my shipping address?', timestamp: '1 hr ago' },
        { id: genId(), role: 'agent', text: 'You can update your shipping address in Settings > Account > Addresses. Would you like me to walk you through it?', timestamp: '1 hr ago' },
        { id: genId(), role: 'customer', text: 'Got it, thanks for the quick help!', timestamp: '1 hr ago' },
      ],
    },
    {
      id: genId(),
      customerName: 'David Park',
      channel: 'chat',
      status: 'escalated',
      lastMessage: 'I want a full refund for the defective product.',
      timestamp: '45 min ago',
      sessionId: 'sess_' + genId(),
      messages: [
        { id: genId(), role: 'customer', text: 'The product I received is defective. I want a full refund.', timestamp: '50 min ago' },
        { id: genId(), role: 'agent', text: 'I am sorry to hear about the defective product, David. Since this involves a refund over our standard threshold, I am escalating this to our returns team for immediate processing.', timestamp: '45 min ago' },
      ],
      escalationReason: 'Refund request for defective product',
      escalationSummary: 'Customer received defective product (SKU: PRD-4421). Requesting full refund of $189.99. Product within return window. Photos of defect provided.',
    },
    {
      id: genId(),
      customerName: 'Rachel Kim',
      channel: 'voice',
      status: 'resolved',
      lastMessage: 'Password reset completed successfully.',
      timestamp: '2 hr ago',
      sessionId: 'sess_' + genId(),
      messages: [
        { id: genId(), role: 'customer', text: 'I cannot log into my account. I forgot my password.', timestamp: '2 hr ago' },
        { id: genId(), role: 'agent', text: 'No problem. I have sent a password reset link to your registered email. Please check your inbox.', timestamp: '2 hr ago' },
      ],
    },
    {
      id: genId(),
      customerName: 'Thomas Wright',
      channel: 'chat',
      status: 'escalated',
      lastMessage: 'This is the third time I am reporting this issue.',
      timestamp: '3 hr ago',
      sessionId: 'sess_' + genId(),
      messages: [
        { id: genId(), role: 'customer', text: 'This is the third time I am reporting this issue. My subscription keeps getting charged after I cancelled.', timestamp: '3 hr ago' },
        { id: genId(), role: 'agent', text: 'I sincerely apologize for the recurring issue, Thomas. I am escalating this to our billing department with high priority to ensure it is resolved permanently.', timestamp: '3 hr ago' },
      ],
      escalationReason: 'Recurring billing after cancellation - 3rd report',
      escalationSummary: 'Repeat complaint. Customer cancelled subscription on Jan 5 but has been charged for Feb and Mar. Two previous tickets (#1192, #1305) were marked resolved but issue persists. High priority.',
    },
  ]
}

// ========== ERROR BOUNDARY ==========
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center" style={{ background: 'hsl(160, 30%, 4%)', color: 'hsl(160, 20%, 95%)' }}>
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-sm mb-4" style={{ color: 'hsl(160, 15%, 60%)' }}>{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 rounded-lg text-sm font-medium"
              style={{ background: 'hsl(160, 70%, 40%)', color: 'hsl(160, 20%, 98%)' }}
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ========== SUB COMPONENTS ==========

function StatusBadge({ status }: { status: ConversationStatus }) {
  const styles: Record<ConversationStatus, { bg: string; text: string; dot: string }> = {
    active: { bg: 'rgba(34, 197, 94, 0.15)', text: 'hsl(142, 65%, 45%)', dot: 'hsl(142, 65%, 45%)' },
    resolved: { bg: 'hsla(160, 22%, 15%, 0.6)', text: 'hsl(160, 15%, 60%)', dot: 'hsl(160, 15%, 60%)' },
    escalated: { bg: 'rgba(239, 68, 68, 0.15)', text: 'hsl(0, 70%, 55%)', dot: 'hsl(0, 70%, 55%)' },
  }
  const s = styles[status]
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium"
      style={{ background: s.bg, color: s.text }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.dot }} />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  )
}

function ChannelBadge({ channel }: { channel: ConversationChannel }) {
  const isChat = channel === 'chat'
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium"
      style={{
        background: isChat ? 'hsla(160, 70%, 40%, 0.15)' : 'hsla(200, 50%, 55%, 0.15)',
        color: isChat ? 'hsl(160, 70%, 50%)' : 'hsl(200, 50%, 55%)',
      }}
    >
      {isChat ? <RiChat3Line size={11} /> : <RiPhoneLine size={11} />}
      {isChat ? 'Chat' : 'Voice'}
    </span>
  )
}

function StatCard({ icon, label, value, accent, pulse }: { icon: React.ReactNode; label: string; value: string | number; accent?: boolean; pulse?: boolean }) {
  return (
    <div
      className="rounded-xl p-5 border transition-all duration-200"
      style={{
        background: 'hsl(160, 30%, 6%)',
        borderColor: 'hsl(160, 22%, 15%)',
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <span style={{ color: accent ? 'hsl(160, 70%, 40%)' : 'hsl(160, 15%, 60%)' }}>{icon}</span>
        {pulse && (
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: 'hsl(142, 65%, 45%)' }} />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5" style={{ background: 'hsl(142, 65%, 45%)' }} />
          </span>
        )}
      </div>
      <div className="text-2xl font-bold tracking-tight" style={{ color: 'hsl(160, 20%, 95%)' }}>{value}</div>
      <div className="text-xs mt-1" style={{ color: 'hsl(160, 15%, 60%)' }}>{label}</div>
    </div>
  )
}

function Spinner({ size = 16 }: { size?: number }) {
  return <RiLoader4Line size={size} className="animate-spin" style={{ color: 'hsl(160, 70%, 40%)' }} />
}

// ========== DASHBOARD SCREEN ==========
function DashboardScreen({ conversations, sampleDataOn }: { conversations: Conversation[]; sampleDataOn: boolean }) {
  const [channelFilter, setChannelFilter] = useState<'all' | 'chat' | 'voice'>('all')

  const totalConversations = sampleDataOn ? 47 : conversations.length
  const activeCount = sampleDataOn ? 3 : conversations.filter(c => c.status === 'active').length
  const escalatedCount = sampleDataOn ? 5 : conversations.filter(c => c.status === 'escalated').length
  const avgResponseTime = sampleDataOn ? '1.2m' : (conversations.length > 0 ? '1.4m' : '--')

  const filtered = conversations.filter(c => channelFilter === 'all' || c.channel === channelFilter)
  const escalated = conversations.filter(c => c.status === 'escalated')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'hsl(160, 20%, 95%)' }}>Dashboard</h1>
        <p className="text-sm mt-1" style={{ color: 'hsl(160, 15%, 60%)' }}>Overview of your customer service operations</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<RiMessage2Line size={20} />} label="Total Conversations" value={totalConversations} />
        <StatCard icon={<RiTimeLine size={20} />} label="Active Now" value={activeCount} accent pulse />
        <StatCard icon={<RiAlertLine size={20} />} label="Escalated" value={escalatedCount} />
        <StatCard icon={<RiTimerLine size={20} />} label="Avg Response Time" value={avgResponseTime} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Recent Conversations */}
        <div className="lg:col-span-3">
          <div className="rounded-xl border overflow-hidden" style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)' }}>
            <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
              <h2 className="text-sm font-semibold" style={{ color: 'hsl(160, 20%, 95%)' }}>Recent Conversations</h2>
              <div className="flex gap-1 rounded-lg p-0.5" style={{ background: 'hsl(160, 22%, 15%)' }}>
                {(['all', 'chat', 'voice'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setChannelFilter(f)}
                    className="px-3 py-1 text-xs font-medium rounded-md transition-colors"
                    style={{
                      background: channelFilter === f ? 'hsl(160, 70%, 40%)' : 'transparent',
                      color: channelFilter === f ? 'hsl(160, 20%, 98%)' : 'hsl(160, 15%, 60%)',
                    }}
                  >
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
              {filtered.length === 0 ? (
                <div className="p-8 text-center text-sm" style={{ color: 'hsl(160, 15%, 60%)' }}>
                  No conversations yet -- your agents are ready to serve.
                </div>
              ) : (
                filtered.map(conv => (
                  <div key={conv.id} className="p-4 flex items-start gap-3 transition-colors cursor-pointer" style={{ borderColor: 'hsl(160, 22%, 15%)' }} onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'hsl(160, 25%, 12%)' }} onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}>
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: 'hsl(160, 22%, 15%)', color: 'hsl(160, 70%, 40%)' }}>
                      {conv.customerName.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium truncate" style={{ color: 'hsl(160, 20%, 95%)' }}>{conv.customerName}</span>
                        <ChannelBadge channel={conv.channel} />
                        <StatusBadge status={conv.status} />
                      </div>
                      <p className="text-xs truncate" style={{ color: 'hsl(160, 15%, 60%)' }}>{conv.lastMessage}</p>
                    </div>
                    <span className="text-xs flex-shrink-0 whitespace-nowrap" style={{ color: 'hsl(160, 15%, 60%)' }}>{conv.timestamp}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Escalation Queue */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border overflow-hidden" style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)' }}>
            <div className="p-4 border-b flex items-center gap-2" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
              <RiAlertLine size={16} style={{ color: 'hsl(0, 70%, 55%)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'hsl(160, 20%, 95%)' }}>Escalation Queue</h2>
              <span className="ml-auto text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: 'rgba(239, 68, 68, 0.15)', color: 'hsl(0, 70%, 55%)' }}>{escalated.length}</span>
            </div>
            <div className="divide-y" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
              {escalated.length === 0 ? (
                <div className="p-6 text-center text-sm" style={{ color: 'hsl(160, 15%, 60%)' }}>
                  No escalated conversations
                </div>
              ) : (
                escalated.map(conv => (
                  <div key={conv.id} className="p-4">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium" style={{ color: 'hsl(160, 20%, 95%)' }}>{conv.customerName}</span>
                      <ChannelBadge channel={conv.channel} />
                    </div>
                    <p className="text-xs mb-1" style={{ color: 'hsl(0, 70%, 55%)' }}>{conv.escalationReason || 'Escalation required'}</p>
                    <span className="text-xs" style={{ color: 'hsl(160, 15%, 60%)' }}>{conv.timestamp}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ========== CHAT CONSOLE SCREEN ==========
function ChatConsoleScreen({ conversations, setConversations, activeAgentId, setActiveAgentId }: {
  conversations: Conversation[]
  setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>
  activeAgentId: string | null
  setActiveAgentId: React.Dispatch<React.SetStateAction<string | null>>
}) {
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null)
  const [messageInput, setMessageInput] = useState('')
  const [sending, setSending] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const chatConversations = conversations.filter(c => c.channel === 'chat')
  const filteredChats = chatConversations.filter(c =>
    c.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  )
  const selectedConv = conversations.find(c => c.id === selectedConvId)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [selectedConv?.messages?.length])

  const handleSendMessage = useCallback(async () => {
    if (!messageInput.trim() || sending) return

    let targetConvId = selectedConvId
    if (!targetConvId) {
      const newConv: Conversation = {
        id: genId(),
        customerName: 'You',
        channel: 'chat',
        status: 'active',
        lastMessage: messageInput,
        timestamp: 'Just now',
        sessionId: 'sess_' + genId(),
        messages: [],
      }
      setConversations(prev => [newConv, ...prev])
      targetConvId = newConv.id
      setSelectedConvId(newConv.id)
    }

    const userMsg: ChatMessage = {
      id: genId(),
      role: 'customer',
      text: messageInput,
      timestamp: 'Just now',
    }

    setConversations(prev =>
      prev.map(c =>
        c.id === targetConvId
          ? { ...c, messages: [...c.messages, userMsg], lastMessage: messageInput, timestamp: 'Just now' }
          : c
      )
    )

    const sentMessage = messageInput
    setMessageInput('')
    setSending(true)
    setActiveAgentId(CHAT_AGENT_ID)

    try {
      const currentConv = conversations.find(c => c.id === targetConvId)
      const result = await callAIAgent(sentMessage, CHAT_AGENT_ID, {
        session_id: currentConv?.sessionId || 'sess_' + genId(),
      })

      if (result?.success) {
        let parsed = result?.response?.result
        if (typeof parsed === 'string') {
          try {
            parsed = JSON.parse(parsed)
          } catch {
            parsed = { message: parsed, escalated: false, escalation_reason: '', escalation_summary: '' }
          }
        }

        const agentMessage = parsed?.message || parsed?.text || 'I received your message.'
        const isEscalated = parsed?.escalated || false
        const escalationReason = parsed?.escalation_reason || ''
        const escalationSummary = parsed?.escalation_summary || ''

        const agentMsg: ChatMessage = {
          id: genId(),
          role: 'agent',
          text: agentMessage,
          timestamp: 'Just now',
        }

        setConversations(prev =>
          prev.map(c =>
            c.id === targetConvId
              ? {
                  ...c,
                  messages: [...c.messages, agentMsg],
                  lastMessage: agentMessage.substring(0, 80) + (agentMessage.length > 80 ? '...' : ''),
                  timestamp: 'Just now',
                  status: isEscalated ? 'escalated' : c.status,
                  escalationReason: isEscalated ? escalationReason : c.escalationReason,
                  escalationSummary: isEscalated ? escalationSummary : c.escalationSummary,
                }
              : c
          )
        )
      } else {
        const errMsg: ChatMessage = {
          id: genId(),
          role: 'agent',
          text: 'Sorry, I encountered an issue processing your request. Please try again.',
          timestamp: 'Just now',
        }
        setConversations(prev =>
          prev.map(c =>
            c.id === targetConvId ? { ...c, messages: [...c.messages, errMsg] } : c
          )
        )
      }
    } catch {
      const errMsg: ChatMessage = {
        id: genId(),
        role: 'agent',
        text: 'Connection error. Please try again.',
        timestamp: 'Just now',
      }
      setConversations(prev =>
        prev.map(c =>
          c.id === targetConvId ? { ...c, messages: [...c.messages, errMsg] } : c
        )
      )
    } finally {
      setSending(false)
      setActiveAgentId(null)
    }
  }, [messageInput, selectedConvId, sending, conversations, setConversations, setActiveAgentId])

  return (
    <div className="flex gap-0 rounded-xl border overflow-hidden" style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)', height: 'calc(100vh - 120px)' }}>
      {/* Left panel - sessions */}
      <div className="w-72 flex-shrink-0 border-r flex flex-col" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
        <div className="p-3 border-b" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
          <div className="relative">
            <RiSearchLine size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'hsl(160, 15%, 60%)' }} />
            <input
              type="text"
              placeholder="Search chats..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-lg text-sm outline-none border"
              style={{ background: 'hsl(160, 22%, 15%)', borderColor: 'hsl(160, 22%, 20%)', color: 'hsl(160, 20%, 95%)' }}
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {/* New conversation button */}
          <button
            onClick={() => {
              setSelectedConvId(null)
              setMessageInput('')
            }}
            className="w-full p-3 text-left text-sm font-medium border-b flex items-center gap-2 transition-colors"
            style={{ borderColor: 'hsl(160, 22%, 15%)', color: 'hsl(160, 70%, 40%)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'hsl(160, 25%, 12%)' }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
          >
            <RiChat3Line size={14} />
            New Conversation
          </button>
          {filteredChats.length === 0 ? (
            <div className="p-4 text-xs text-center" style={{ color: 'hsl(160, 15%, 60%)' }}>No chat sessions found</div>
          ) : (
            filteredChats.map(conv => (
              <button
                key={conv.id}
                onClick={() => setSelectedConvId(conv.id)}
                className="w-full p-3 text-left border-b transition-colors"
                style={{
                  borderColor: 'hsl(160, 22%, 15%)',
                  background: selectedConvId === conv.id ? 'hsl(160, 25%, 12%)' : 'transparent',
                }}
                onMouseEnter={e => { if (selectedConvId !== conv.id) (e.currentTarget as HTMLElement).style.background = 'hsla(160, 25%, 12%, 0.5)' }}
                onMouseLeave={e => { if (selectedConvId !== conv.id) (e.currentTarget as HTMLElement).style.background = 'transparent' }}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-medium truncate" style={{ color: 'hsl(160, 20%, 95%)' }}>{conv.customerName}</span>
                  <StatusBadge status={conv.status} />
                </div>
                <p className="text-xs truncate" style={{ color: 'hsl(160, 15%, 60%)' }}>{conv.lastMessage}</p>
                <span className="text-xs mt-1 block" style={{ color: 'hsl(160, 15%, 50%)' }}>{conv.timestamp}</span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right panel - messages */}
      <div className="flex-1 flex flex-col min-w-0">
        {selectedConv ? (
          <>
            {/* Header */}
            <div className="p-4 border-b flex items-center gap-3" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: 'hsl(160, 22%, 15%)', color: 'hsl(160, 70%, 40%)' }}>
                {selectedConv.customerName.split(' ').map(n => n[0]).join('')}
              </div>
              <div>
                <div className="text-sm font-semibold" style={{ color: 'hsl(160, 20%, 95%)' }}>{selectedConv.customerName}</div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={selectedConv.status} />
                  {selectedConv.status === 'escalated' && (
                    <span className="text-xs" style={{ color: 'hsl(0, 70%, 55%)' }}>{selectedConv.escalationReason}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {Array.isArray(selectedConv.messages) && selectedConv.messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.role === 'agent' ? 'justify-end' : 'justify-start'}`}>
                  <div className="flex items-end gap-2 max-w-[70%]">
                    {msg.role === 'customer' && (
                      <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(160, 22%, 15%)' }}>
                        <RiUser3Line size={12} style={{ color: 'hsl(160, 15%, 60%)' }} />
                      </div>
                    )}
                    <div
                      className="px-3.5 py-2.5 rounded-xl text-sm"
                      style={{
                        background: msg.role === 'agent' ? 'hsl(160, 70%, 40%)' : 'hsl(160, 22%, 15%)',
                        color: msg.role === 'agent' ? 'hsl(160, 20%, 98%)' : 'hsl(160, 20%, 95%)',
                        borderBottomRightRadius: msg.role === 'agent' ? '4px' : undefined,
                        borderBottomLeftRadius: msg.role === 'customer' ? '4px' : undefined,
                      }}
                    >
                      {renderMarkdown(msg.text)}
                      <div className="text-xs mt-1 opacity-60">{msg.timestamp}</div>
                    </div>
                    {msg.role === 'agent' && (
                      <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'hsla(160, 70%, 40%, 0.2)' }}>
                        <RiRobot2Line size={12} style={{ color: 'hsl(160, 70%, 40%)' }} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-end">
                  <div className="px-4 py-3 rounded-xl flex items-center gap-2" style={{ background: 'hsla(160, 70%, 40%, 0.15)' }}>
                    <Spinner size={14} />
                    <span className="text-xs" style={{ color: 'hsl(160, 70%, 40%)' }}>Agent is typing...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-3 border-t" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageInput}
                  onChange={e => setMessageInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage() } }}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2.5 rounded-lg text-sm outline-none border"
                  style={{ background: 'hsl(160, 22%, 15%)', borderColor: 'hsl(160, 22%, 20%)', color: 'hsl(160, 20%, 95%)' }}
                  disabled={sending}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!messageInput.trim() || sending}
                  className="px-4 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium transition-opacity disabled:opacity-40"
                  style={{ background: 'hsl(160, 70%, 40%)', color: 'hsl(160, 20%, 98%)' }}
                >
                  {sending ? <Spinner size={14} /> : <RiSendPlaneFill size={14} />}
                  Send
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8">
            <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: 'hsl(160, 22%, 15%)' }}>
              <RiChat3Line size={28} style={{ color: 'hsl(160, 70%, 40%)' }} />
            </div>
            <h3 className="text-lg font-semibold" style={{ color: 'hsl(160, 20%, 95%)' }}>Chat Console</h3>
            <p className="text-sm text-center max-w-xs" style={{ color: 'hsl(160, 15%, 60%)' }}>Select a conversation from the list or start a new one to begin chatting with the AI support agent.</p>
            {/* Quick input for new conversation */}
            <div className="flex gap-2 w-full max-w-md mt-4">
              <input
                type="text"
                value={messageInput}
                onChange={e => setMessageInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage() } }}
                placeholder="Start a new conversation..."
                className="flex-1 px-4 py-2.5 rounded-lg text-sm outline-none border"
                style={{ background: 'hsl(160, 22%, 15%)', borderColor: 'hsl(160, 22%, 20%)', color: 'hsl(160, 20%, 95%)' }}
              />
              <button
                onClick={handleSendMessage}
                disabled={!messageInput.trim() || sending}
                className="px-4 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium transition-opacity disabled:opacity-40"
                style={{ background: 'hsl(160, 70%, 40%)', color: 'hsl(160, 20%, 98%)' }}
              >
                <RiSendPlaneFill size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ========== VOICE CONSOLE SCREEN ==========
function VoiceConsoleScreen({ setActiveAgentId }: { setActiveAgentId: React.Dispatch<React.SetStateAction<string | null>> }) {
  const [callStatus, setCallStatus] = useState<CallStatus>('idle')
  const [transcripts, setTranscripts] = useState<VoiceTranscript[]>([])
  const [callDuration, setCallDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [audioLevel, setAudioLevel] = useState(0)
  const [errorMsg, setErrorMsg] = useState('')

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const playbackContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const nextPlayTimeRef = useRef(0)
  const isMutedRef = useRef(false)
  const transcriptsEndRef = useRef<HTMLDivElement>(null)
  const animFrameRef = useRef<number>(0)
  const callStatusRef = useRef<CallStatus>('idle')

  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  useEffect(() => {
    callStatusRef.current = callStatus
  }, [callStatus])

  useEffect(() => {
    transcriptsEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [transcripts.length])

  const cleanupCall = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }
    if (playbackContextRef.current) {
      playbackContextRef.current.close().catch(() => {})
      playbackContextRef.current = null
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = 0
    }
    nextPlayTimeRef.current = 0
    setAudioLevel(0)
  }, [])

  useEffect(() => {
    return () => {
      cleanupCall()
    }
  }, [cleanupCall])

  const endCall = useCallback(() => {
    cleanupCall()
    setCallStatus('ended')
    setActiveAgentId(null)
  }, [cleanupCall, setActiveAgentId])

  const startCall = useCallback(async () => {
    setCallStatus('connecting')
    setErrorMsg('')
    setTranscripts([])
    setCallDuration(0)
    setActiveAgentId(VOICE_AGENT_ID)

    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: VOICE_AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error('Failed to start voice session')
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate || 24000

      if (!wsUrl) throw new Error('No WebSocket URL received')

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = async () => {
        setCallStatus('active')

        // Start duration timer
        const startTime = Date.now()
        timerRef.current = setInterval(() => {
          setCallDuration(Math.floor((Date.now() - startTime) / 1000))
        }, 1000)

        try {
          const audioContext = new AudioContext({ sampleRate })
          audioContextRef.current = audioContext

          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          streamRef.current = stream

          const source = audioContext.createMediaStreamSource(stream)
          const processor = audioContext.createScriptProcessor(4096, 1, 1)
          processorRef.current = processor

          // Connect through silent gain node to prevent echo
          const silentGain = audioContext.createGain()
          silentGain.gain.value = 0
          silentGain.connect(audioContext.destination)
          source.connect(processor)
          processor.connect(silentGain)

          // Analyser for audio level visualization
          const analyser = audioContext.createAnalyser()
          analyser.fftSize = 256
          source.connect(analyser)
          const dataArray = new Uint8Array(analyser.frequencyBinCount)

          const updateLevel = () => {
            if (audioContextRef.current) {
              analyser.getByteFrequencyData(dataArray)
              const avg = dataArray.reduce((sum, val) => sum + val, 0) / dataArray.length
              setAudioLevel(avg / 255)
              animFrameRef.current = requestAnimationFrame(updateLevel)
            }
          }
          updateLevel()

          processor.onaudioprocess = (e) => {
            if (isMutedRef.current) return
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return

            const float32 = e.inputBuffer.getChannelData(0)
            const int16 = new Int16Array(float32.length)
            for (let i = 0; i < float32.length; i++) {
              int16[i] = Math.max(-32768, Math.min(32767, Math.floor(float32[i] * 32768)))
            }
            const bytes = new Uint8Array(int16.buffer)
            let binaryStr = ''
            for (let i = 0; i < bytes.length; i++) {
              binaryStr += String.fromCharCode(bytes[i])
            }
            const base64 = btoa(binaryStr)
            wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64, sampleRate }))
          }

          // Playback context
          const playbackContext = new AudioContext({ sampleRate })
          playbackContextRef.current = playbackContext
          nextPlayTimeRef.current = 0
        } catch (micErr) {
          setErrorMsg('Microphone access denied. Please allow microphone access.')
          endCall()
        }
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          if (msg.type === 'audio' && msg.audio) {
            const playbackCtx = playbackContextRef.current
            if (!playbackCtx) return

            const binaryStr = atob(msg.audio)
            const bytes = new Uint8Array(binaryStr.length)
            for (let i = 0; i < binaryStr.length; i++) {
              bytes[i] = binaryStr.charCodeAt(i)
            }
            const int16Data = new Int16Array(bytes.buffer)
            const float32Data = new Float32Array(int16Data.length)
            for (let i = 0; i < int16Data.length; i++) {
              float32Data[i] = int16Data[i] / 32768
            }

            const buffer = playbackCtx.createBuffer(1, float32Data.length, playbackCtx.sampleRate)
            buffer.getChannelData(0).set(float32Data)
            const sourceNode = playbackCtx.createBufferSource()
            sourceNode.buffer = buffer
            sourceNode.connect(playbackCtx.destination)

            const now = playbackCtx.currentTime
            const startTime = Math.max(now, nextPlayTimeRef.current)
            sourceNode.start(startTime)
            nextPlayTimeRef.current = startTime + buffer.duration
          } else if (msg.type === 'transcript') {
            const role = msg.role === 'user' ? 'user' : 'assistant'
            const text = msg.text || ''
            if (text.trim()) {
              setTranscripts(prev => {
                const lastItem = prev.length > 0 ? prev[prev.length - 1] : null
                if (lastItem && lastItem.role === role) {
                  const updated = [...prev]
                  updated[updated.length - 1] = { ...lastItem, text: text }
                  return updated
                }
                return [...prev, { role, text, timestamp: new Date().toLocaleTimeString() }]
              })
            }
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Voice error occurred')
          }
        } catch {
          // Ignore parse errors
        }
      }

      ws.onerror = () => {
        setErrorMsg('WebSocket connection error')
        endCall()
      }

      ws.onclose = () => {
        if (callStatusRef.current === 'active' || callStatusRef.current === 'connecting') {
          setCallStatus('ended')
          setActiveAgentId(null)
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start call')
      setCallStatus('idle')
      setActiveAgentId(null)
    }
  }, [endCall, setActiveAgentId])

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'hsl(160, 20%, 95%)' }}>Voice Console</h1>
        <p className="text-sm mt-1" style={{ color: 'hsl(160, 15%, 60%)' }}>Real-time voice interactions with the AI support agent</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Call Controls */}
        <div className="lg:col-span-2">
          <div className="rounded-xl border p-6 flex flex-col items-center gap-6" style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)' }}>
            {/* Status */}
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  background: callStatus === 'active' ? 'hsl(142, 65%, 45%)' : callStatus === 'connecting' ? 'hsl(45, 90%, 50%)' : 'hsl(160, 15%, 40%)',
                  boxShadow: callStatus === 'active' ? '0 0 8px hsl(142, 65%, 45%)' : 'none',
                }}
              />
              <span className="text-sm font-medium" style={{ color: 'hsl(160, 20%, 95%)' }}>
                {callStatus === 'idle' && 'Ready to Call'}
                {callStatus === 'connecting' && 'Connecting...'}
                {callStatus === 'active' && 'Call Active'}
                {callStatus === 'ended' && 'Call Ended'}
              </span>
            </div>

            {/* Timer */}
            {(callStatus === 'active' || callStatus === 'ended') && (
              <div className="text-3xl font-mono font-bold tracking-wider" style={{ color: 'hsl(160, 20%, 95%)' }}>
                {formatTime(callDuration)}
              </div>
            )}

            {/* Audio Level */}
            {callStatus === 'active' && (
              <div className="w-full max-w-xs">
                <div className="flex items-center gap-1 justify-center h-12">
                  {Array.from({ length: 20 }).map((_, i) => {
                    const barHeight = Math.max(4, audioLevel * 48 * (0.3 + Math.abs(Math.sin(i * 0.5)) * 0.7))
                    return (
                      <div
                        key={i}
                        className="w-1.5 rounded-full transition-all duration-75"
                        style={{
                          height: `${barHeight}px`,
                          background: audioLevel > 0.05 ? 'hsl(160, 70%, 40%)' : 'hsl(160, 22%, 20%)',
                          opacity: 0.4 + (audioLevel * 0.6),
                        }}
                      />
                    )
                  })}
                </div>
              </div>
            )}

            {/* Main Call Button */}
            <button
              onClick={() => {
                if (callStatus === 'idle' || callStatus === 'ended') {
                  startCall()
                } else if (callStatus === 'active') {
                  endCall()
                }
              }}
              disabled={callStatus === 'connecting'}
              className="w-20 h-20 rounded-full flex items-center justify-center transition-all duration-200 disabled:opacity-50"
              style={{
                background: callStatus === 'active' ? 'hsl(0, 63%, 31%)' : 'hsl(160, 70%, 40%)',
                boxShadow: callStatus === 'active' ? '0 0 20px hsla(0, 63%, 31%, 0.4)' : '0 0 20px hsla(160, 70%, 40%, 0.3)',
              }}
            >
              {callStatus === 'connecting' ? (
                <RiLoader4Line size={32} className="animate-spin" style={{ color: 'white' }} />
              ) : callStatus === 'active' ? (
                <RiStopCircleLine size={32} style={{ color: 'white' }} />
              ) : (
                <RiPhoneFill size={32} style={{ color: 'white' }} />
              )}
            </button>

            <p className="text-xs" style={{ color: 'hsl(160, 15%, 60%)' }}>
              {callStatus === 'idle' && 'Click to start a voice call'}
              {callStatus === 'connecting' && 'Establishing connection...'}
              {callStatus === 'active' && 'Click to end call'}
              {callStatus === 'ended' && 'Click to start a new call'}
            </p>

            {/* Mute button */}
            {callStatus === 'active' && (
              <button
                onClick={() => setIsMuted(prev => !prev)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors"
                style={{
                  background: isMuted ? 'hsla(0, 63%, 31%, 0.2)' : 'hsl(160, 22%, 15%)',
                  color: isMuted ? 'hsl(0, 70%, 55%)' : 'hsl(160, 20%, 95%)',
                }}
              >
                {isMuted ? <RiMicOffLine size={16} /> : <RiMicLine size={16} />}
                {isMuted ? 'Unmute' : 'Mute'}
              </button>
            )}

            {errorMsg && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm" style={{ background: 'hsla(0, 63%, 31%, 0.15)', color: 'hsl(0, 70%, 55%)' }}>
                <RiErrorWarningLine size={14} />
                {errorMsg}
              </div>
            )}
          </div>
        </div>

        {/* Transcript */}
        <div className="lg:col-span-3">
          <div className="rounded-xl border flex flex-col" style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)', height: '500px' }}>
            <div className="p-4 border-b flex items-center gap-2" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
              <RiFileTextLine size={16} style={{ color: 'hsl(160, 70%, 40%)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'hsl(160, 20%, 95%)' }}>Live Transcript</h2>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {transcripts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-2" style={{ color: 'hsl(160, 15%, 60%)' }}>
                  <RiVolumeUpLine size={32} />
                  <p className="text-sm">{callStatus === 'active' ? 'Listening...' : 'Transcript will appear here during a call'}</p>
                </div>
              ) : (
                transcripts.map((t, i) => (
                  <div key={i} className={`flex ${t.role === 'assistant' ? 'justify-end' : 'justify-start'}`}>
                    <div className="flex items-start gap-2 max-w-[80%]">
                      {t.role === 'user' && (
                        <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'hsl(160, 22%, 15%)' }}>
                          <RiUser3Line size={12} style={{ color: 'hsl(160, 15%, 60%)' }} />
                        </div>
                      )}
                      <div>
                        <span className="text-xs block mb-1" style={{ color: 'hsl(160, 15%, 50%)' }}>
                          {t.role === 'user' ? 'Customer' : 'Agent'} - {t.timestamp}
                        </span>
                        <div
                          className="px-3 py-2 rounded-lg text-sm"
                          style={{
                            background: t.role === 'assistant' ? 'hsla(160, 70%, 40%, 0.15)' : 'hsl(160, 22%, 15%)',
                            color: 'hsl(160, 20%, 95%)',
                          }}
                        >
                          {t.text}
                        </div>
                      </div>
                      {t.role === 'assistant' && (
                        <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'hsla(160, 70%, 40%, 0.2)' }}>
                          <RiRobot2Line size={12} style={{ color: 'hsl(160, 70%, 40%)' }} />
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              <div ref={transcriptsEndRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ========== ESCALATIONS SCREEN ==========
function EscalationsScreen({ conversations, setConversations }: {
  conversations: Conversation[]
  setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'resolved'>('all')
  const [channelFilter, setChannelFilter] = useState<'all' | 'chat' | 'voice'>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const escalated = conversations.filter(c => c.status === 'escalated' || (c.escalationReason && c.escalationReason.length > 0))
  const filtered = escalated.filter(c => {
    const matchChannel = channelFilter === 'all' || c.channel === channelFilter
    const matchStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'pending'
          ? c.status === 'escalated'
          : c.status === 'resolved'
    return matchChannel && matchStatus
  })

  const handleResolve = (id: string) => {
    setConversations(prev =>
      prev.map(c =>
        c.id === id ? { ...c, status: 'resolved' as ConversationStatus } : c
      )
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'hsl(160, 20%, 95%)' }}>Escalations</h1>
          <p className="text-sm mt-1" style={{ color: 'hsl(160, 15%, 60%)' }}>Conversations flagged for human review</p>
        </div>
        <div className="flex gap-2">
          <div className="flex gap-1 rounded-lg p-0.5" style={{ background: 'hsl(160, 22%, 15%)' }}>
            {(['all', 'pending', 'resolved'] as const).map(f => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className="px-3 py-1 text-xs font-medium rounded-md transition-colors"
                style={{
                  background: statusFilter === f ? 'hsl(160, 70%, 40%)' : 'transparent',
                  color: statusFilter === f ? 'hsl(160, 20%, 98%)' : 'hsl(160, 15%, 60%)',
                }}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          <div className="flex gap-1 rounded-lg p-0.5" style={{ background: 'hsl(160, 22%, 15%)' }}>
            {(['all', 'chat', 'voice'] as const).map(f => (
              <button
                key={f}
                onClick={() => setChannelFilter(f)}
                className="px-3 py-1 text-xs font-medium rounded-md transition-colors"
                style={{
                  background: channelFilter === f ? 'hsl(160, 70%, 40%)' : 'transparent',
                  color: channelFilter === f ? 'hsl(160, 20%, 98%)' : 'hsl(160, 15%, 60%)',
                }}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border p-12 text-center" style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)' }}>
            <RiCheckboxCircleLine size={32} className="mx-auto mb-3" style={{ color: 'hsl(160, 70%, 40%)' }} />
            <p className="text-sm" style={{ color: 'hsl(160, 15%, 60%)' }}>No escalations matching your filters</p>
          </div>
        ) : (
          filtered.map(conv => {
            const isExpanded = expandedId === conv.id
            return (
              <div
                key={conv.id}
                className="rounded-xl border overflow-hidden transition-all"
                style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)' }}
              >
                <button
                  className="w-full p-4 flex items-center gap-3 text-left transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : conv.id)}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'hsl(160, 25%, 12%)' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
                >
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: conv.status === 'escalated' ? 'hsl(0, 70%, 55%)' : 'hsl(142, 65%, 45%)' }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-medium" style={{ color: 'hsl(160, 20%, 95%)' }}>{conv.customerName}</span>
                      <ChannelBadge channel={conv.channel} />
                      <StatusBadge status={conv.status} />
                    </div>
                    <p className="text-xs" style={{ color: 'hsl(0, 70%, 55%)' }}>{conv.escalationReason || 'Escalation required'}</p>
                  </div>
                  <span className="text-xs flex-shrink-0" style={{ color: 'hsl(160, 15%, 60%)' }}>{conv.timestamp}</span>
                  {isExpanded ? <RiArrowUpSLine size={18} style={{ color: 'hsl(160, 15%, 60%)' }} /> : <RiArrowDownSLine size={18} style={{ color: 'hsl(160, 15%, 60%)' }} />}
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 border-t" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
                    {conv.escalationSummary && (
                      <div className="mt-3 p-3 rounded-lg" style={{ background: 'hsla(0, 63%, 31%, 0.1)' }}>
                        <h4 className="text-xs font-semibold mb-1.5" style={{ color: 'hsl(0, 70%, 55%)' }}>Escalation Summary</h4>
                        <p className="text-sm" style={{ color: 'hsl(160, 20%, 95%)' }}>{conv.escalationSummary}</p>
                      </div>
                    )}

                    <div className="mt-3 space-y-2">
                      <h4 className="text-xs font-semibold" style={{ color: 'hsl(160, 15%, 60%)' }}>Conversation History</h4>
                      {Array.isArray(conv.messages) && conv.messages.map(msg => (
                        <div key={msg.id} className="flex gap-2 items-start">
                          <span className="text-xs font-medium w-16 flex-shrink-0 pt-0.5" style={{ color: msg.role === 'agent' ? 'hsl(160, 70%, 40%)' : 'hsl(160, 15%, 60%)' }}>
                            {msg.role === 'agent' ? 'Agent' : 'Customer'}
                          </span>
                          <p className="text-sm flex-1" style={{ color: 'hsl(160, 20%, 95%)' }}>{msg.text}</p>
                        </div>
                      ))}
                    </div>

                    {conv.status === 'escalated' && (
                      <button
                        onClick={() => handleResolve(conv.id)}
                        className="mt-4 px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-opacity hover:opacity-80"
                        style={{ background: 'hsl(142, 65%, 45%)', color: 'white' }}
                      >
                        <RiCheckLine size={14} />
                        Mark as Resolved
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

// ========== KNOWLEDGE BASE SCREEN ==========
function KnowledgeBaseScreen() {
  const { documents, loading, error, fetchDocuments, uploadDocument, removeDocuments, crawlSite } = useRAGKnowledgeBase()
  const [crawlUrl, setCrawlUrl] = useState('')
  const [crawling, setCrawling] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchDocuments(RAG_ID)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setUploading(true)
    setStatusMessage('')

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const validation = validateFile(file)
      if (!validation.valid) {
        setStatusMessage(validation.error || 'Invalid file type')
        continue
      }
      const result = await uploadDocument(RAG_ID, file)
      if (result.success) {
        setStatusMessage(`Successfully uploaded: ${file.name}`)
      } else {
        setStatusMessage(result.error || 'Upload failed')
      }
    }
    setUploading(false)
  }

  const handleDelete = async (fileName: string) => {
    if (!fileName) return
    const result = await removeDocuments(RAG_ID, [fileName])
    if (result.success) {
      setStatusMessage(`Deleted: ${fileName}`)
    } else {
      setStatusMessage(result.error || 'Delete failed')
    }
  }

  const handleCrawl = async () => {
    if (!crawlUrl.trim()) return
    setCrawling(true)
    setStatusMessage('')
    const result = await crawlSite(RAG_ID, crawlUrl)
    if (result.success) {
      setStatusMessage(`Successfully crawled: ${crawlUrl}`)
      setCrawlUrl('')
      await fetchDocuments(RAG_ID)
    } else {
      setStatusMessage(result.error || 'Crawl failed')
    }
    setCrawling(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    handleUpload(e.dataTransfer.files)
  }

  const docList = Array.isArray(documents) ? documents : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'hsl(160, 20%, 95%)' }}>Knowledge Base</h1>
        <p className="text-sm mt-1" style={{ color: 'hsl(160, 15%, 60%)' }}>Manage documents that power your AI support agents</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Area */}
        <div className="space-y-4">
          <div
            className="rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer"
            style={{
              borderColor: dragOver ? 'hsl(160, 70%, 40%)' : 'hsl(160, 22%, 15%)',
              background: dragOver ? 'hsla(160, 70%, 40%, 0.05)' : 'hsl(160, 30%, 6%)',
            }}
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.docx,.txt"
              multiple
              onChange={e => handleUpload(e.target.files)}
            />
            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <Spinner size={28} />
                <p className="text-sm" style={{ color: 'hsl(160, 70%, 40%)' }}>Uploading...</p>
              </div>
            ) : (
              <>
                <RiUploadCloud2Line size={40} className="mx-auto mb-3" style={{ color: 'hsl(160, 70%, 40%)' }} />
                <p className="text-sm font-medium mb-1" style={{ color: 'hsl(160, 20%, 95%)' }}>
                  Drop files here or click to browse
                </p>
                <p className="text-xs" style={{ color: 'hsl(160, 15%, 60%)' }}>Supports PDF, DOCX, TXT</p>
              </>
            )}
          </div>

          {/* Website Crawl */}
          <div className="rounded-xl border p-4" style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)' }}>
            <div className="flex items-center gap-2 mb-3">
              <RiGlobalLine size={16} style={{ color: 'hsl(160, 70%, 40%)' }} />
              <h3 className="text-sm font-semibold" style={{ color: 'hsl(160, 20%, 95%)' }}>Crawl Website</h3>
            </div>
            <div className="flex gap-2">
              <input
                type="url"
                value={crawlUrl}
                onChange={e => setCrawlUrl(e.target.value)}
                placeholder="https://example.com/docs"
                className="flex-1 px-3 py-2 rounded-lg text-sm outline-none border"
                style={{ background: 'hsl(160, 22%, 15%)', borderColor: 'hsl(160, 22%, 20%)', color: 'hsl(160, 20%, 95%)' }}
              />
              <button
                onClick={handleCrawl}
                disabled={!crawlUrl.trim() || crawling}
                className="px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-opacity disabled:opacity-40"
                style={{ background: 'hsl(160, 70%, 40%)', color: 'hsl(160, 20%, 98%)' }}
              >
                {crawling ? <Spinner size={14} /> : <RiGlobalLine size={14} />}
                Crawl
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm" style={{ background: 'hsl(160, 22%, 15%)', color: 'hsl(160, 20%, 95%)' }}>
              <RiInformationLine size={14} style={{ color: 'hsl(160, 70%, 40%)' }} />
              {statusMessage}
            </div>
          )}
        </div>

        {/* Documents List */}
        <div className="rounded-xl border overflow-hidden" style={{ background: 'hsl(160, 30%, 6%)', borderColor: 'hsl(160, 22%, 15%)' }}>
          <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
            <div className="flex items-center gap-2">
              <RiDatabase2Line size={16} style={{ color: 'hsl(160, 70%, 40%)' }} />
              <h3 className="text-sm font-semibold" style={{ color: 'hsl(160, 20%, 95%)' }}>Documents</h3>
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'hsl(160, 22%, 15%)', color: 'hsl(160, 15%, 60%)' }}>{docList.length}</span>
            </div>
            <button
              onClick={() => fetchDocuments(RAG_ID)}
              className="p-1.5 rounded-md transition-colors"
              style={{ color: 'hsl(160, 15%, 60%)' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'hsl(160, 70%, 40%)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'hsl(160, 15%, 60%)' }}
            >
              <RiRefreshLine size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
          <div className="divide-y max-h-96 overflow-y-auto" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
            {loading && docList.length === 0 ? (
              <div className="p-8 text-center">
                <Spinner size={20} />
                <p className="text-xs mt-2" style={{ color: 'hsl(160, 15%, 60%)' }}>Loading documents...</p>
              </div>
            ) : docList.length === 0 ? (
              <div className="p-8 text-center text-sm" style={{ color: 'hsl(160, 15%, 60%)' }}>
                No documents uploaded yet
              </div>
            ) : (
              docList.map((doc, idx) => (
                <div key={doc?.id || `doc-${idx}`} className="p-3 flex items-center gap-3 transition-colors" style={{ borderColor: 'hsl(160, 22%, 15%)' }}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(160, 22%, 15%)' }}>
                    <RiFileLine size={16} style={{ color: 'hsl(160, 70%, 40%)' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: 'hsl(160, 20%, 95%)' }}>{doc?.fileName || 'Unknown'}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs uppercase" style={{ color: 'hsl(160, 15%, 60%)' }}>{doc?.fileType || 'file'}</span>
                      {doc?.status && (
                        <span
                          className="text-xs px-1.5 py-0.5 rounded"
                          style={{
                            background: doc.status === 'active' ? 'rgba(34, 197, 94, 0.15)' : doc.status === 'processing' ? 'rgba(234, 179, 8, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            color: doc.status === 'active' ? 'hsl(142, 65%, 45%)' : doc.status === 'processing' ? 'hsl(45, 90%, 50%)' : 'hsl(0, 70%, 55%)',
                          }}
                        >
                          {doc.status}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(doc?.fileName || '')}
                    className="p-1.5 rounded-md transition-colors flex-shrink-0"
                    style={{ color: 'hsl(160, 15%, 60%)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'hsl(0, 70%, 55%)' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'hsl(160, 15%, 60%)' }}
                  >
                    <RiDeleteBinLine size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
          {error && (
            <div className="p-3 text-xs border-t flex items-center gap-2" style={{ borderColor: 'hsl(160, 22%, 15%)', color: 'hsl(0, 70%, 55%)' }}>
              <RiErrorWarningLine size={12} />
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ========== MAIN PAGE ==========
export default function Page() {
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Load mock data for sample mode
  useEffect(() => {
    if (sampleDataOn) {
      setConversations(createMockConversations())
    } else {
      setConversations([])
    }
  }, [sampleDataOn])

  const navItems: { screen: Screen; icon: React.ReactNode; label: string }[] = [
    { screen: 'dashboard', icon: <RiDashboardLine size={18} />, label: 'Dashboard' },
    { screen: 'chat', icon: <RiChat3Line size={18} />, label: 'Chat Console' },
    { screen: 'voice', icon: <RiPhoneLine size={18} />, label: 'Voice Console' },
    { screen: 'escalations', icon: <RiAlertLine size={18} />, label: 'Escalations' },
    { screen: 'knowledge', icon: <RiDatabase2Line size={18} />, label: 'Knowledge Base' },
  ]

  const agents = [
    { id: CHAT_AGENT_ID, name: 'Chat Support Agent', desc: 'Handles text-based customer inquiries' },
    { id: VOICE_AGENT_ID, name: 'Voice Support Agent', desc: 'Handles voice-based customer calls' },
  ]

  return (
    <ErrorBoundary>
      <div
        style={{ ...THEME_VARS, fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif', letterSpacing: '-0.01em', lineHeight: '1.5' } as React.CSSProperties}
        className="min-h-screen flex"
      >
        {/* Sidebar */}
        <aside
          className="flex-shrink-0 flex flex-col border-r h-screen sticky top-0 transition-all duration-200"
          style={{
            width: sidebarCollapsed ? '64px' : '260px',
            background: 'hsl(160, 30%, 5%)',
            borderColor: 'hsl(160, 22%, 12%)',
          }}
        >
          {/* Logo */}
          <div className="p-4 border-b flex items-center gap-3" style={{ borderColor: 'hsl(160, 22%, 12%)' }}>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'hsla(160, 70%, 40%, 0.15)' }}>
              <RiHeadphoneLine size={18} style={{ color: 'hsl(160, 70%, 40%)' }} />
            </div>
            {!sidebarCollapsed && (
              <span className="text-lg font-bold tracking-tight" style={{ color: 'hsl(160, 20%, 95%)' }}>OmniServe</span>
            )}
          </div>

          {/* Navigation */}
          <nav className="flex-1 py-2 px-2 space-y-1">
            {navItems.map(item => {
              const isActive = activeScreen === item.screen
              return (
                <button
                  key={item.screen}
                  onClick={() => setActiveScreen(item.screen)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
                  style={{
                    background: isActive ? 'hsl(160, 22%, 12%)' : 'transparent',
                    color: isActive ? 'hsl(160, 20%, 95%)' : 'hsl(160, 15%, 60%)',
                    borderLeft: isActive ? '3px solid hsl(160, 70%, 40%)' : '3px solid transparent',
                  }}
                  onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'hsla(160, 22%, 12%, 0.5)' }}
                  onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'transparent' }}
                >
                  <span style={{ color: isActive ? 'hsl(160, 70%, 40%)' : 'hsl(160, 15%, 60%)' }}>
                    {item.icon}
                  </span>
                  {!sidebarCollapsed && item.label}
                </button>
              )
            })}
          </nav>

          {/* Agent Status */}
          {!sidebarCollapsed && (
            <div className="p-3 border-t" style={{ borderColor: 'hsl(160, 22%, 12%)' }}>
              <div className="text-xs font-semibold mb-2 px-1" style={{ color: 'hsl(160, 15%, 60%)' }}>Agent Status</div>
              {agents.map(agent => (
                <div key={agent.id} className="flex items-center gap-2 px-1 py-1.5">
                  <span className="relative flex h-2 w-2">
                    {activeAgentId === agent.id && (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: 'hsl(160, 70%, 40%)' }} />
                    )}
                    <span
                      className="relative inline-flex rounded-full h-2 w-2"
                      style={{ background: activeAgentId === agent.id ? 'hsl(160, 70%, 40%)' : 'hsl(160, 22%, 20%)' }}
                    />
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs block truncate" style={{ color: activeAgentId === agent.id ? 'hsl(160, 20%, 95%)' : 'hsl(160, 15%, 60%)' }}>
                      {agent.name}
                    </span>
                    <span className="text-xs block truncate" style={{ color: 'hsl(160, 15%, 45%)' }}>
                      {agent.desc}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Collapse toggle */}
          <div className="p-3 border-t" style={{ borderColor: 'hsl(160, 22%, 12%)' }}>
            <button
              onClick={() => setSidebarCollapsed(prev => !prev)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors"
              style={{ color: 'hsl(160, 15%, 60%)' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'hsla(160, 22%, 12%, 0.5)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent' }}
            >
              <RiSettings3Line size={16} />
              {!sidebarCollapsed && 'Collapse'}
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 overflow-y-auto" style={{ background: 'hsl(160, 30%, 4%)' }}>
          {/* Top Bar */}
          <div className="sticky top-0 z-10 px-6 py-3 border-b flex items-center justify-between" style={{ background: 'hsla(160, 30%, 4%, 0.9)', borderColor: 'hsl(160, 22%, 15%)', backdropFilter: 'blur(12px)' }}>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold" style={{ color: 'hsl(160, 20%, 95%)' }}>
                {navItems.find(n => n.screen === activeScreen)?.label || 'Dashboard'}
              </h2>
              {activeAgentId && (
                <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs" style={{ background: 'hsla(160, 70%, 40%, 0.15)', color: 'hsl(160, 70%, 40%)' }}>
                  <Spinner size={10} />
                  Agent processing...
                </span>
              )}
            </div>

            {/* Sample Data Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: 'hsl(160, 15%, 60%)' }}>Sample Data</span>
              <button
                onClick={() => setSampleDataOn(prev => !prev)}
                className="transition-colors"
                style={{ color: sampleDataOn ? 'hsl(160, 70%, 40%)' : 'hsl(160, 22%, 20%)' }}
              >
                {sampleDataOn ? <RiToggleFill size={28} /> : <RiToggleLine size={28} />}
              </button>
            </div>
          </div>

          {/* Screen Content */}
          <div className="p-6">
            {activeScreen === 'dashboard' && (
              <DashboardScreen conversations={conversations} sampleDataOn={sampleDataOn} />
            )}
            {activeScreen === 'chat' && (
              <ChatConsoleScreen
                conversations={conversations}
                setConversations={setConversations}
                activeAgentId={activeAgentId}
                setActiveAgentId={setActiveAgentId}
              />
            )}
            {activeScreen === 'voice' && (
              <VoiceConsoleScreen setActiveAgentId={setActiveAgentId} />
            )}
            {activeScreen === 'escalations' && (
              <EscalationsScreen conversations={conversations} setConversations={setConversations} />
            )}
            {activeScreen === 'knowledge' && (
              <KnowledgeBaseScreen />
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
