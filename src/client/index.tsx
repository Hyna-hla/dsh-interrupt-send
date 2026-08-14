/**
 * dsh-interrupt-send — web client half.
 *
 * Mounts one small button into the composer tool row (`conversation.input.right`,
 * session-scope list slot). While a turn is running and the draft is non-empty,
 * the button shows; clicking it cancels the running turn (the Host keeps
 * queued work and reaches quiescence) and then submits the draft through the
 * input machine's normal path, so the draft clears and the message opens the
 * next turn immediately. Ordinary Enter keeps its queue/steer policy — the
 * button is the opt-in interrupt channel.
 */
import { createElement, useState } from 'react'
import type { ClientContext, SessionId } from '@deepseek-ai/dsh-client-runtime/client'
// Pulls the SlotMap augmentation declaring `conversation.input.right` and the
// session standard kit (useInput / inputActions).
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
// Pulls the Context augmentation that adds the `locale` service.
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'

const zh = {
  nav: '打断发送',
  label: '打断发送',
  title: '中止当前回合，立即把草稿作为下一条消息发送（普通回车仍然排队）',
} as const

export type InterruptKey = keyof typeof zh

export const en: Record<InterruptKey, string> = {
  nav: 'Interrupt & Send',
  label: 'Interrupt & Send',
  title: 'Abort the running turn and send the current draft immediately (plain Enter still queues)',
}

export const NS = 'dsh-interrupt-send'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    [NS]: InterruptKey
  }
}

export const inject = ['slots', 'locale']

interface InterruptInjected {
  /** Best-effort cancel of the running turn for one session (no-op when absent). */
  cancelFor: (sessionId: SessionId) => Promise<void>
}

type InterruptProps = PropsRuntime<'conversation.input.right'> &
  InjectFace<InterruptInjected> &
  PropsLocale<typeof NS>

function InterruptSendButton({ session, input, inputActions, cancelFor, t }: InterruptProps) {
  const [busy, setBusy] = useState(false)
  const draft = input.draft.trim()
  if (input.phase !== 'plain' || !session.running || draft.length === 0) return null

  const onClick = () => {
    if (busy) return
    setBusy(true)
    void cancelFor(session.sessionId).then(
      () => {
        // Accepted or not, the draft goes out: after a successful cancel it
        // opens the next turn immediately; otherwise it queues normally.
        inputActions.submit()
        setBusy(false)
      },
      () => {
        inputActions.submit()
        setBusy(false)
      },
    )
  }

  return createElement(
    'button',
    {
      type: 'button',
      className: 'dsh_interrupt_send_button',
      title: t('title'),
      disabled: busy,
      onClick,
      style: {
        appearance: 'none',
        background: 'transparent',
        border: '1px solid rgba(255, 122, 69, 0.55)',
        color: 'inherit',
        borderRadius: '999px',
        padding: '2px 10px',
        fontSize: '12px',
        lineHeight: '18px',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        opacity: busy ? 0.6 : 1,
      },
    },
    busy ? '…' : t('label'),
  )
}

export function apply(ctx: ClientContext) {
  const cancelFor = async (sessionId: SessionId): Promise<void> => {
    const binding = ctx.sessions.binding(sessionId)
    if (binding === undefined) return
    await binding.session.cancel()
  }

  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-interrupt-send: dictionaries')
  const t = ctx.locale.bind(NS)

  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right',
    id: 'interrupt-send',
    order: 20,
    label: () => t('nav'),
    locale: NS,
    inject: () => ({ cancelFor }),
  }, InterruptSendButton))
}
