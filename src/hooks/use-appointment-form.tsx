import {
  CalendarDays,
  Clock,
  ClockCheck,
  Link,
  MapPin,
  Tag,
  TextAlignStart,
  Trash2,
  Type,
  User,
  Video,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { IconField, ModeOption, SummaryLine } from '../components/appointment-fields'
import { TimeField } from '../components/time-field'
import { Select } from '../components/select'
import { TooltipButton } from '../components/tooltip'
import { isBookable } from '../lib/agenda'
import type { DatedSlot } from '../lib/agenda'
import { DateField } from '../components/date-field'
import { formatDateLong, todayISO } from '../lib/dates'
import { fitTextarea } from '../lib/misc'
import { MIDNIGHT, STEP, SUGGESTION_STEP, formatRange } from '../lib/time'
import type { Appointment, Category, Schedule } from '../types'

export type AppointmentFormProps = {
  /**
   * O horário (atividade numa data), com o agendamento dele se já houver (editar). `null`: agendamento avulso novo
   * (fora dos horários do cronograma).
   */
  slot: DatedSlot | null
  /** Para escolher o cronograma (obrigatório) e a categoria (opcional). */
  schedules: Schedule[]
  categories: Category[]
  onSave: (values: AppointmentValues) => void
  onDelete?: () => void
  onClose: () => void
}

type Mode = NonNullable<Appointment['mode']>

/**
 * O que o formulário devolve: título, descrição e local, e onde o agendamento fica — data, horário, cronograma e
 * categoria (os do horário, se não foram mudados).
 */
export type AppointmentValues = Pick<Appointment, 'title' | 'description' | 'mode' | 'location'> & {
  placement: Pick<Appointment, 'date' | 'startMinutes' | 'endMinutes'> & { scheduleId: string; categoryId?: string }
}

/** Início sugerido para um agendamento avulso novo: a próxima meia hora (até 23:00). */
function nextStart(): number {
  const now = new Date()
  const minutes = now.getHours() * 60 + now.getMinutes()
  return Math.min(Math.ceil((minutes + 1) / STEP) * STEP, MIDNIGHT - 60)
}

/**
 * O formulário de agendamento (num horário da agenda ou avulso), em partes para quem o mostra (popover ou painel
 * lateral): `label` (título), `fields` (os campos), `actions` (excluir, ao editar), `footer` (Cancelar e salvar) e
 * `titleRef` (o campo de título, focado ao abrir). Campos: título; data e horário; cronograma e categoria (num horário,
 * cada par é uma linha de texto que, clicada, vira os campos); descrição; e se é presencial (com o local) ou online
 * (com o link).
 */
export function useAppointmentForm({ slot, schedules, categories, onSave, onDelete, onClose }: AppointmentFormProps) {
  const titleRef = useRef<HTMLInputElement>(null)
  const saved = slot?.appointment
  // Só as categorias que aceitam agendamentos podem ser escolhidas.
  const bookable = categories.filter(isBookable)
  // Data, horário, cronograma e categoria: os do horário (ou do agendamento dele); no avulso novo, a próxima meia hora
  // de hoje e, se só houver um, o cronograma e a categoria (entre as que aceitam agendamentos).
  const [date, setDate] = useState(slot?.date ?? todayISO())
  const [start, setStart] = useState(() => slot?.startMinutes ?? nextStart())
  const [end, setEnd] = useState(() => slot?.endMinutes ?? Math.min(nextStart() + 60, MIDNIGHT))
  const [scheduleId, setScheduleId] = useState(
    () => slot?.scheduleId ?? (schedules.length === 1 ? schedules[0].id : ''),
  )
  // Editando, a do agendamento (sem categoria, nenhuma); só o avulso novo começa com a única que aceita agendamentos.
  const [categoryId, setCategoryId] = useState(() =>
    slot ? (slot.categoryId ?? '') : bookable.length === 1 ? bookable[0].id : '',
  )
  // Num horário, data/horário e cronograma/categoria aparecem como uma linha de texto cada; clicar nela mostra os campos
  // (e foca o primeiro). No avulso novo, os campos já aparecem.
  const [editWhen, setEditWhen] = useState(!slot)
  const [editWho, setEditWho] = useState(!slot)
  const [focusId, setFocusId] = useState<string | null>(null)
  useEffect(() => {
    if (focusId) document.getElementById(focusId)?.focus()
  }, [focusId])
  // Nomes para as linhas: os atuais; se o cronograma ou a categoria foram excluídos, os do horário.
  const scheduleName = schedules.find((s) => s.id === scheduleId)?.name ?? slot?.scheduleName
  const category = categories.find((c) => c.id === categoryId)
  const categoryName = category?.name ?? slot?.categoryName
  const categoryColor = category?.color ?? slot?.categoryColor
  const [title, setTitle] = useState(saved?.title ?? '')
  const [description, setDescription] = useState(saved?.description ?? '')
  const [mode, setMode] = useState<Mode | undefined>(saved?.mode)
  // Local e link separados: trocar entre presencial e online não perde o que foi digitado no outro.
  const [place, setPlace] = useState(saved?.mode === 'presencial' ? (saved.location ?? '') : '')
  const [link, setLink] = useState(saved?.mode === 'online' ? (saved.location ?? '') : '')

  // Descrição: o textarea cresce com o texto (e ao mudar de largura).
  const [descEl, setDescEl] = useState<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    if (descEl) fitTextarea(descEl)
  }, [descEl, description])
  useEffect(() => {
    if (!descEl) return
    let width = descEl.clientWidth
    const ro = new ResizeObserver(() => {
      if (descEl.clientWidth === width) return
      width = descEl.clientWidth
      fitTextarea(descEl)
    })
    ro.observe(descEl)
    return () => ro.disconnect()
  }, [descEl])

  const trimmedTitle = title.trim()
  const location = (mode === 'presencial' ? place : mode === 'online' ? link : '').trim()
  const canSave = !!trimmedTitle && !!date && end > start && !!scheduleId

  const save = () => {
    if (!canSave) return
    onSave({
      title: trimmedTitle,
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(mode ? { mode } : {}),
      ...(mode && location ? { location } : {}),
      placement: { date, startMinutes: start, endMinutes: end, scheduleId, ...(categoryId ? { categoryId } : {}) },
    })
  }
  const submitOnEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      save()
    }
  }

  const label = saved ? 'Editar agendamento' : slot ? 'Agendar' : 'Novo agendamento'
  const actions = onDelete && (
    <TooltipButton
      content="Excluir agendamento"
      side="bottom"
      aria-label="Excluir agendamento"
      onClick={onDelete}
      className="btn-icon hover:bg-red-50 hover:text-red-600"
    >
      <Trash2 size={17} />
    </TooltipButton>
  )
  const footer = (
    <>
      <button type="button" onClick={onClose} className="btn btn-secondary ml-auto">
        Cancelar
      </button>
      <button type="button" onClick={save} disabled={!canSave} className="btn btn-primary">
        {saved ? 'Salvar' : 'Agendar'}
      </button>
    </>
  )
  const fields = (
    <div className="space-y-5 pt-2">
      <IconField icon={<Type size={16} />}>
        <input
          id="appointment-title"
          ref={titleRef}
          className="input pl-7!"
          aria-label="Título"
          placeholder="Título"
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={submitOnEnter}
        />
      </IconField>

      {/* Quando: data e horário (início e fim). Num horário, uma linha de texto; clicar mostra os campos. */}
      {!editWhen ? (
        <SummaryLine
          icon={<CalendarDays size={16} />}
          label="Editar data e horário"
          onClick={() => {
            setEditWhen(true)
            setFocusId('appointment-date')
          }}
        >
          <span className="inline-block first-letter:uppercase">{formatDateLong(date)}</span>
          <span className="text-(--theme-text-400)"> · </span>
          <span className="tabular-nums">{formatRange(start, end)}</span>
        </SummaryLine>
      ) : (
        <>
          <DateField
            id="appointment-date"
            label="Data"
            icon={<CalendarDays size={16} />}
            value={date}
            onChange={setDate}
          />
          <div className="grid grid-cols-2 gap-4">
            {/* Hora livre: qualquer horário digitado; as sugestões (de 15 em 15 min) filtram pelo texto. */}
            <TimeField
              id="appointment-start"
              label="Início"
              icon={<Clock size={16} />}
              value={start}
              min={0}
              max={MIDNIGHT - 1}
              onChange={(next) => {
                // Mantém a duração quando possível.
                setEnd((e) => Math.min(next + Math.max(e - start, SUGGESTION_STEP), MIDNIGHT))
                setStart(next)
              }}
            />
            <TimeField
              id="appointment-end"
              label="Fim"
              icon={<ClockCheck size={16} />}
              value={end}
              min={start + 1}
              max={MIDNIGHT}
              onChange={setEnd}
            />
          </div>
        </>
      )}

      {/* Cronograma (obrigatório) e categoria (opcional). Num horário, uma linha de texto; clicar mostra os campos. */}
      {!editWho ? (
        <SummaryLine
          icon={<User size={16} />}
          label="Editar cronograma e categoria"
          onClick={() => {
            setEditWho(true)
            setFocusId('appointment-schedule')
          }}
        >
          {scheduleName}
          <span className="text-(--theme-text-400)"> · </span>
          {categoryName ? (
            <>
              {categoryColor && (
                <span
                  aria-hidden
                  className="mr-1.5 inline-block size-2.5 rounded-full align-middle"
                  style={{ backgroundColor: categoryColor }}
                />
              )}
              {categoryName}
            </>
          ) : (
            // Sem categoria: avisa (clicar mostra os campos para escolher uma).
            <span className="text-(--theme-text-400)">Sem categoria</span>
          )}
        </SummaryLine>
      ) : (
        <>
          <Select
            id="appointment-schedule"
            label="Cronograma"
            labelClassName="sr-only"
            icon={<User size={16} />}
            placeholder="Cronograma"
            value={schedules.some((s) => s.id === scheduleId) ? scheduleId : ''}
            options={schedules.map((s) => ({ value: s.id, label: s.name }))}
            onChange={setScheduleId}
          />
          <Select
            id="appointment-category"
            label="Categoria"
            labelClassName="sr-only"
            icon={<Tag size={16} />}
            placeholder="Categoria (opcional)"
            value={bookable.some((c) => c.id === categoryId) ? categoryId : ''}
            // "Sem categoria" no topo: volta para nenhuma.
            options={[
              { value: '', label: 'Sem categoria' },
              ...bookable.map((c) => ({ value: c.id, label: c.name, color: c.color })),
            ]}
            onChange={setCategoryId}
          />
        </>
      )}

      {/* Começa com uma linha e cresce com o texto; Enter quebra a linha, Ctrl/⌘+Enter salva. */}
      <IconField icon={<TextAlignStart size={16} />}>
        <textarea
          id="appointment-description"
          ref={setDescEl}
          rows={1}
          className="input block resize-none overflow-hidden py-2! pl-7!"
          aria-label="Descrição (opcional)"
          placeholder="Descrição (opcional)"
          value={description}
          maxLength={2000}
          onChange={(e) => setDescription(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              save()
            }
          }}
        />
      </IconField>

      {/* Local: presencial (com o endereço) ou online (com o link); nenhum = sem local. */}
      <fieldset className="space-y-2">
        <legend className="sr-only">Local</legend>
        <div className="flex flex-wrap gap-1.5">
          <ModeOption
            checked={mode === 'presencial'}
            onChange={() => setMode((m) => (m === 'presencial' ? undefined : 'presencial'))}
            icon={<MapPin size={15} />}
          >
            Presencial
          </ModeOption>
          <ModeOption
            checked={mode === 'online'}
            onChange={() => setMode((m) => (m === 'online' ? undefined : 'online'))}
            icon={<Video size={15} />}
          >
            Online
          </ModeOption>
        </div>
        {mode === 'presencial' && (
          <IconField icon={<MapPin size={16} />}>
            <input
              aria-label="Local"
              className="input pl-7!"
              value={place}
              maxLength={200}
              placeholder="Endereço (opcional)"
              onChange={(e) => setPlace(e.target.value)}
              onKeyDown={submitOnEnter}
            />
          </IconField>
        )}
        {mode === 'online' && (
          <IconField icon={<Link size={16} />}>
            <input
              aria-label="Link"
              type="url"
              className="input pl-7!"
              value={link}
              maxLength={500}
              placeholder="Link da chamada (opcional)"
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={submitOnEnter}
            />
          </IconField>
        )}
      </fieldset>
    </div>
  )
  return { label, titleRef, fields, actions, footer }
}
