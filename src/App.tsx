import { useEffect, useMemo, useState } from 'react'
import './App.css'

type SeatStatus = 'available' | 'occupied'
type FreshStatus = SeatStatus | 'unknown'

type Seat = {
  id: string
  floorId: string
  zoneId: string
  status: SeatStatus
  updatedAt: number
}

type Zone = {
  id: string
  name: string
  description: string
}

type Floor = {
  id: string
  name: string
  detail: string
  zones: Zone[]
}

const STORAGE_KEY = 'seatscout-demo-seats-v1'
const FRESH_FOR_MS = 15 * 60 * 1000

const FLOORS: Floor[] = [
  {
    id: 'floor-1',
    name: 'Ground floor',
    detail: 'Open study · 30 seats',
    zones: [
      { id: 'windows', name: 'Window seats', description: 'Natural light, individual desks' },
      { id: 'quiet', name: 'Quiet corner', description: 'Low-noise focus area' },
      { id: 'commons', name: 'Study commons', description: 'Shared tables and outlets' },
    ],
  },
  {
    id: 'floor-2',
    name: 'Floor 2',
    detail: 'Silent study · 30 seats',
    zones: [
      { id: 'carrels', name: 'Reading carrels', description: 'Private desks for deep work' },
      { id: 'north', name: 'North windows', description: 'Bright individual seating' },
      { id: 'archive', name: 'Stacks area', description: 'Quiet desks by the collections' },
    ],
  },
  {
    id: 'floor-3',
    name: 'Floor 3',
    detail: 'Group study · 30 seats',
    zones: [
      { id: 'collab', name: 'Collaboration tables', description: 'Large tables for project teams' },
      { id: 'lounge', name: 'Study lounge', description: 'Sofas and relaxed seating' },
      { id: 'project', name: 'Project booths', description: 'Small-group work spots' },
    ],
  },
]

function createDemoSeats(): Seat[] {
  return FLOORS.flatMap((floor, floorIndex) =>
    floor.zones.flatMap((zone, zoneIndex) =>
      Array.from({ length: 10 }, (_, seatIndex) => {
        const index = floorIndex * 30 + zoneIndex * 10 + seatIndex
        const ageMinutes = (index * 7 + 3) % 23

        return {
          id: `${floorIndex + 1}${String.fromCharCode(65 + zoneIndex)}-${String(seatIndex + 1).padStart(2, '0')}`,
          floorId: floor.id,
          zoneId: zone.id,
          status: (index * 3 + floorIndex) % 5 < 2 ? 'available' : 'occupied',
          updatedAt: Date.now() - ageMinutes * 60 * 1000,
        }
      }),
    ),
  )
}

function isSeat(value: unknown): value is Seat {
  if (typeof value !== 'object' || value === null) return false
  const seat = value as Record<string, unknown>

  return (
    typeof seat.id === 'string' &&
    typeof seat.floorId === 'string' &&
    typeof seat.zoneId === 'string' &&
    (seat.status === 'available' || seat.status === 'occupied') &&
    typeof seat.updatedAt === 'number' &&
    Number.isFinite(seat.updatedAt)
  )
}

function loadSeats(): { seats: Seat[]; notice: string | null } {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return { seats: createDemoSeats(), notice: null }

    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed) || !parsed.every(isSeat)) {
      return {
        seats: createDemoSeats(),
        notice: 'Saved demo data was invalid, so sample seats are shown instead.',
      }
    }

    return { seats: parsed, notice: null }
  } catch {
    return {
      seats: createDemoSeats(),
      notice: 'Saved demo data could not be read. Sample seats are shown instead.',
    }
  }
}

function freshStatus(seat: Seat, now: number): FreshStatus {
  return now - seat.updatedAt > FRESH_FOR_MS ? 'unknown' : seat.status
}

function timeSince(timestamp: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - timestamp) / 60_000))
  if (minutes === 0) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  return `${Math.floor(minutes / 60)}h ago`
}

function App() {
  const [initialState] = useState(loadSeats)
  const [seats, setSeats] = useState(initialState.seats)
  const [storageNotice, setStorageNotice] = useState(initialState.notice)
  const [activeFloorId, setActiveFloorId] = useState(FLOORS[0].id)
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null)
  const [editingSeatId, setEditingSeatId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(interval)
  }, [])

  const activeFloor = FLOORS.find((floor) => floor.id === activeFloorId) ?? FLOORS[0]
  const floorSeats = useMemo(
    () => seats.filter((seat) => seat.floorId === activeFloorId),
    [activeFloorId, seats],
  )
  const visibleSeats = useMemo(
    () => floorSeats.filter((seat) => !activeZoneId || seat.zoneId === activeZoneId),
    [activeZoneId, floorSeats],
  )
  const reportedSeats = floorSeats.filter((seat) => freshStatus(seat, now) !== 'unknown')
  const availableCount = reportedSeats.filter((seat) => freshStatus(seat, now) === 'available').length
  const occupiedCount = reportedSeats.filter((seat) => freshStatus(seat, now) === 'occupied').length
  const activeSeat = seats.find((seat) => seat.id === editingSeatId) ?? null
  const activeZone = activeFloor.zones.find((zone) => zone.id === activeZoneId) ?? null

  useEffect(() => {
    if (!activeSeat) return

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setEditingSeatId(null)
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [activeSeat])

  function openEditor(seatId?: string) {
    const fallbackSeat = visibleSeats[0] ?? floorSeats[0] ?? seats[0]
    setEditingSeatId(seatId ?? fallbackSeat?.id ?? null)
    setNotice(null)
  }

  function startSeatUpdate() {
    setNotice('Tap a seat on the map to share its current status.')
    document.getElementById('seat-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  function persistSeats(nextSeats: Seat[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSeats))
      setStorageNotice(null)
    } catch {
      setStorageNotice('This browser could not save changes. Your updates may not persist after closing the page.')
    }
  }

  function saveSeatStatus(status: SeatStatus) {
    if (!activeSeat) return

    const updatedSeats = seats.map((seat) =>
      seat.id === activeSeat.id ? { ...seat, status, updatedAt: Date.now() } : seat,
    )
    setSeats(updatedSeats)
    persistSeats(updatedSeats)
    setNow(Date.now())
    setNotice(`${activeSeat.id} marked ${status}. Thanks for helping your campus!`)
    setEditingSeatId(null)
  }

  function resetDemo() {
    const demoSeats = createDemoSeats()
    setSeats(demoSeats)
    persistSeats(demoSeats)
    setNow(Date.now())
    setEditingSeatId(null)
    setNotice('Sample seat activity restored.')
  }

  const occupancyPercent =
    reportedSeats.length === 0 ? 0 : Math.round((occupiedCount / reportedSeats.length) * 100)

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="SeatScout home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M8 24V10.5A2.5 2.5 0 0 1 10.5 8h11A2.5 2.5 0 0 1 24 10.5V24M8 17h16M11 24v2m10-2v2" />
              <path d="M13 13h6" />
            </svg>
          </span>
          <span>seat<span className="brand-light">scout</span></span>
        </a>
        <div className="topbar-meta">
          <span className="library-label">
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M10 17s5-4.1 5-8.5a5 5 0 1 0-10 0C5 12.9 10 17 10 17Z" />
              <circle cx="10" cy="8.5" r="1.7" />
            </svg>
            Campus library
          </span>
          <span className="demo-pill"><span /> Local demo</span>
        </div>
      </header>

      <main id="top">
        <section className="intro">
          <div className="intro-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> A better study break starts here</p>
            <h1>Find your quiet<br className="desktop-break" /> corner.</h1>
            <p className="intro-description">
              Explore a sample library layout and try reporting seats. Updates stay fresh for 15 minutes on this device.
            </p>
            <button className="primary-button" type="button" onClick={startSeatUpdate}>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M10 4v12M4 10h12" />
              </svg>
              Update a seat
            </button>
            {notice && <p className="action-notice" role="status">{notice}</p>}
          </div>

          <div className="overview-card">
            <div className="overview-top">
              <div>
                <p className="card-overline">{activeFloor.name}</p>
                <p className="overview-title">Right now</p>
              </div>
              <div className="live-tag"><span /> SAMPLE DATA</div>
            </div>
            <div className="availability-number">{availableCount}<span> / {floorSeats.length}</span></div>
            <p className="availability-label">seats reported free</p>
            <div className="progress-track" aria-label={`${occupancyPercent}% of recently reported seats are occupied`}>
              <span style={{ width: `${occupancyPercent}%` }} />
            </div>
            <div className="overview-bottom">
              <span><i className="legend-dot occupied-dot" /> {occupiedCount} in use</span>
              <span>{floorSeats.length - reportedSeats.length} need a check</span>
            </div>
          </div>
        </section>

        <section className="floor-section" aria-label="Choose a floor">
          <div className="section-heading">
            <div>
              <p className="section-kicker">EXPLORE THE LIBRARY</p>
              <h2>Choose your floor</h2>
            </div>
            <button className="reset-button" type="button" onClick={resetDemo}>
              Reset demo
            </button>
          </div>
          <div className="floor-tabs" role="tablist" aria-label="Library floors">
            {FLOORS.map((floor) => (
              <button
                className={`floor-tab${activeFloorId === floor.id ? ' active' : ''}`}
                key={floor.id}
                type="button"
                role="tab"
                aria-selected={activeFloorId === floor.id}
                onClick={() => {
                  setActiveFloorId(floor.id)
                  setActiveZoneId(null)
                }}
              >
                <span className="floor-tab-icon" aria-hidden="true">
                  <svg viewBox="0 0 20 20" fill="none">
                    <path d="M3.5 16.5h13M5 16.5V4.8l5-1.6 5 1.6v11.7M8 7h.01M12 7h.01M8 10h.01M12 10h.01M8 13h4" />
                  </svg>
                </span>
                <span className="floor-tab-copy">
                  <strong>{floor.name}</strong>
                  <small>{floor.detail}</small>
                </span>
                <span className="floor-tab-arrow" aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        </section>

        <section className="map-layout" aria-label="Seat availability">
          <div className="map-card" id="seat-map">
            <div className="map-header">
              <div>
                <div className="map-title-row">
                  <h2>Seat map</h2>
                  <span className="floor-badge">{activeFloor.name}</span>
                </div>
                <p>{activeZone ? activeZone.name : 'Tap a seat to share a quick update'}</p>
              </div>
              {activeZoneId && (
                <button className="clear-filter" type="button" onClick={() => setActiveZoneId(null)}>
                  Clear zone
                </button>
              )}
            </div>

            <div className="map-canvas">
              <div className="map-wall-label">WINDOWS</div>
              <div className="seat-grid">
                {visibleSeats.map((seat) => {
                  const status = freshStatus(seat, now)
                  const zone = activeFloor.zones.find((item) => item.id === seat.zoneId)
                  return (
                    <button
                      className={`seat seat-${status}${editingSeatId === seat.id ? ' seat-selected' : ''}`}
                      key={seat.id}
                      type="button"
                      aria-label={`${seat.id}, ${status === 'unknown' ? 'needs a fresh report' : status}. Click to update.`}
                      title={`${seat.id} · ${status === 'unknown' ? 'Needs a fresh report' : status} · ${zone?.name ?? ''}`}
                      onClick={() => openEditor(seat.id)}
                    >
                      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M6 12V8.2A2.2 2.2 0 0 1 8.2 6h7.6A2.2 2.2 0 0 1 18 8.2V12M5 12h14v5H5zM7 17v2m10-2v2" />
                      </svg>
                    </button>
                  )
                })}
              </div>
              <div className="map-aisle"><span>QUIET STUDY AREA</span></div>
              <div className="map-legend">
                <span><i className="legend-dot available-dot" /> Available</span>
                <span><i className="legend-dot occupied-dot" /> In use</span>
                <span><i className="legend-dot unknown-dot" /> Needs a check</span>
              </div>
            </div>
            {storageNotice && <p className="storage-notice" role="status">{storageNotice}</p>}
          </div>

          <aside className="zones-panel">
            <div className="zones-heading">
              <div>
                <p className="section-kicker">MAKE IT YOURS</p>
                <h2>Study zones</h2>
              </div>
              <span className="zone-count">03</span>
            </div>
            <div className="zone-list">
              {activeFloor.zones.map((zone, index) => {
                const zoneSeats = floorSeats.filter((seat) => seat.zoneId === zone.id)
                const zoneAvailable = zoneSeats.filter((seat) => freshStatus(seat, now) === 'available').length
                const selected = activeZoneId === zone.id
                return (
                  <button
                    className={`zone-card${selected ? ' zone-card-active' : ''}`}
                    key={zone.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveZoneId(selected ? null : zone.id)}
                  >
                    <span className={`zone-icon zone-icon-${index + 1}`} aria-hidden="true">
                      {index === 0 ? (
                        <svg viewBox="0 0 24 24" fill="none"><path d="M4 18h16M6 18V7h12v11M9 10h6M9 13h6" /></svg>
                      ) : index === 1 ? (
                        <svg viewBox="0 0 24 24" fill="none"><path d="M5 19V6l7-2 7 2v13M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 19v-3h4v3" /></svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none"><path d="M4 17h16M6 17V8h12v9M9 11h6M9 14h6M8 20v-3m8 3v-3" /></svg>
                      )}
                    </span>
                    <span className="zone-copy">
                      <strong>{zone.name}</strong>
                      <small>{zone.description}</small>
                      <span className="zone-availability">
                        {zoneAvailable} {zoneAvailable === 1 ? 'seat' : 'seats'} free <span>·</span> {zoneSeats.length} total
                      </span>
                    </span>
                    <span className="zone-chevron" aria-hidden="true">→</span>
                  </button>
                )
              })}
            </div>
            <div className="tip-card">
              <span className="tip-spark" aria-hidden="true">✳</span>
              <div>
                <strong>A little campus kindness</strong>
                <p>Leaving? Update your seat so someone else can find it.</p>
              </div>
            </div>
          </aside>
        </section>

        <footer className="page-footer">
          <span>SeatScout <span className="footer-divider">/</span> Built for better study days</span>
          <span><i className="legend-dot available-dot" /> Updates on this device only</span>
        </footer>
      </main>

      {activeSeat && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setEditingSeatId(null)
        }}>
          <section
            className="report-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
          >
            <button className="dialog-close" type="button" aria-label="Close" onClick={() => setEditingSeatId(null)}>×</button>
            <p className="section-kicker">QUICK SEAT UPDATE</p>
            <h2 id="dialog-title">What’s the status?</h2>
            <p className="dialog-description">
              Seat <strong>{activeSeat.id}</strong> · {FLOORS.find((floor) => floor.id === activeSeat.floorId)?.name}
            </p>
            <p className="dialog-current">
              Last report: {freshStatus(activeSeat, now) === 'unknown' ? 'needs a fresh check' : freshStatus(activeSeat, now)} · {timeSince(activeSeat.updatedAt, now)}
            </p>
            <div className="dialog-actions">
              <button className="status-choice choice-available" type="button" onClick={() => saveSeatStatus('available')}>
                <i className="legend-dot available-dot" />
                It’s free
              </button>
              <button className="status-choice choice-occupied" type="button" onClick={() => saveSeatStatus('occupied')}>
                <i className="legend-dot occupied-dot" />
                In use
              </button>
            </div>
            <p className="dialog-footnote">Your update is anonymous and stays fresh for 15 minutes.</p>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
