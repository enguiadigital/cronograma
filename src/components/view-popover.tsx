import { Check, Clock, Copy, MapPin, Tag, TextAlignStart, Video } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { DatedSlot } from '../lib/agenda'
import { formatDateLong } from '../lib/dates'
import { DAYS, formatRange } from '../lib/time'
import type { Activity, Category } from '../types'
import { AnchoredPopover } from './anchored-popover'
import { TooltipButton } from './tooltip'

type Shell = {
  /** Aberto (false = animando a saída; ao terminar, `onClosed`). */
  open?: boolean
  onClosed?: () => void
  getAnchor: () => Element | null
  onClose: () => void
}

/**
 * Popovers só para ver (página do link compartilhado): o mesmo popover do app, com as informações em linhas (ícone e
 * texto) no lugar dos campos. Atividade: à direita do bloco, como o de editar. Horário da agenda: com o topo no topo da
 * linha, no centro da tela, como o de agendar. No celular, um drawer.
 */
export function ActivityViewPopover({
  activity,
  category,
  ...shell
}: Shell & { activity: Activity; category: Category | undefined }) {
  return (
    <AnchoredPopover {...shell} label="Atividade">
      <Rows>
        <CategoryRow name={category?.name ?? 'Categoria removida'} color={category?.color} />
        <Row icon={<Clock size={16} />}>
          {DAYS[activity.day]}, {formatRange(activity.startMinutes, activity.endMinutes)}
        </Row>
        {activity.description && <DescriptionRow text={activity.description} />}
      </Rows>
    </AnchoredPopover>
  )
}

export function SlotViewPopover({ slot, ...shell }: Shell & { slot: DatedSlot }) {
  const { appointment } = slot
  const time = (
    <Row icon={<Clock size={16} />}>
      <span className="first-letter:uppercase">{formatDateLong(slot.date)}</span>
      <span className="block text-(--theme-text-500)">{formatRange(slot.startMinutes, slot.endMinutes)}</span>
    </Row>
  )
  const category = slot.categoryName && <CategoryRow name={slot.categoryName} color={slot.categoryColor} />
  return (
    <AnchoredPopover
      {...shell}
      label={appointment ? 'Agendamento' : 'Horário livre'}
      placement={{
        side: 'bottom',
        align: 'center',
        // Topo do popover no topo da linha e, na horizontal, no centro da tela (como o popover de agendar).
        sideOffset: ({ anchor }) => -anchor.height,
        alignOffset: () => {
          const r = shell.getAnchor()?.getBoundingClientRect()
          return r ? window.innerWidth / 2 - (r.left + r.width / 2) : 0
        },
      }}
    >
      {appointment ? (
        <Rows>
          <p className="text-base font-semibold break-words text-(--theme-text-900)">{appointment.title}</p>
          {time}
          {category}
          {appointment.mode && (
            <Row icon={appointment.mode === 'online' ? <Video size={16} /> : <MapPin size={16} />}>
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  {appointment.mode === 'online' ? 'Online' : 'Presencial'}
                  {appointment.location &&
                    (appointment.mode === 'online' && /^https?:\/\//.test(appointment.location) ? (
                      <a
                        href={appointment.location}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate text-(--theme-accent) underline-offset-2 hover:underline"
                      >
                        {appointment.location.replace(/^https?:\/\//, '')}
                      </a>
                    ) : (
                      <span className="block break-words text-(--theme-text-500)">{appointment.location}</span>
                    ))}
                </div>
                {appointment.location && (
                  <CopyButton
                    text={appointment.location}
                    label={appointment.mode === 'online' ? 'Copiar link' : 'Copiar endereço'}
                  />
                )}
              </div>
            </Row>
          )}
          {appointment.description && <DescriptionRow text={appointment.description} />}
        </Rows>
      ) : (
        <Rows>
          {time}
          {category}
          {slot.activityDescription && <DescriptionRow text={slot.activityDescription} />}
        </Rows>
      )}
    </AnchoredPopover>
  )
}

function Rows({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 pb-1 text-sm">{children}</div>
}

/** Uma informação: o ícone à esquerda (na cor dos ícones dos campos do app) e o texto. */
function Row({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span aria-hidden className="mt-0.5 shrink-0 text-(--theme-text-400)">
        {icon}
      </span>
      <div className="min-w-0 flex-1 text-(--theme-text-900)">{children}</div>
    </div>
  )
}

function CategoryRow({ name, color }: { name: string; color?: string }) {
  return (
    <Row icon={<Tag size={16} />}>
      <span className="flex items-center gap-2">
        {color && <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
        <span className="truncate">{name}</span>
      </span>
    </Row>
  )
}

function DescriptionRow({ text }: { text: string }) {
  return (
    <Row icon={<TextAlignStart size={16} />}>
      <p className="whitespace-pre-line break-words">{text}</p>
    </Row>
  )
}

/** Copia o link (online) ou o endereço (presencial); mostra um "certo" por 2 s depois de copiar. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <TooltipButton
      content={copied ? 'Copiado' : label}
      side="top"
      aria-label={label}
      onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
      // Centrado na primeira linha (o texto "Online"/"Presencial"), sem empurrar a linha para baixo.
      className="btn-icon -my-2 -mr-2 size-8"
    >
      {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
    </TooltipButton>
  )
}
