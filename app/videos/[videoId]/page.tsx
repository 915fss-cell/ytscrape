import { notFound } from "next/navigation"
import { Sidebar } from "../../components/sidebar"
import { formatDateTime, formatNumber, getKstDate } from "../../../lib/dashboard"
import { getVideoHistory } from "../../../lib/video-history"

export const dynamic = "force-dynamic"

type PageProps = {
  params: Promise<{ videoId: string }>
  searchParams: Promise<{ date?: string; mode?: string; month?: string; year?: string }>
}

export default async function VideoDetailPage({ params, searchParams }: PageProps) {
  const { videoId } = await params
  const { date, mode, month, year } = await searchParams
  const history = await getVideoHistory(videoId)
  if (!history) notFound()

  const latest = history.snapshots[0]
  const historyMode = mode === "daily" ? "daily" : "hourly"
  const availableDates = [...new Set(history.snapshots.map((snapshot) => getKstDate(snapshot.observedAt)))].sort()
  const selectedDate = date || getKstDate(latest?.observedAt || null)
  const daySnapshots = history.snapshots.filter((snapshot) => getKstDate(snapshot.observedAt) === selectedDate)
  const allDailySnapshots = [...availableDates].reverse().map((availableDate) => history.snapshots.filter((snapshot) => getKstDate(snapshot.observedAt) === availableDate).at(-1)).filter((snapshot): snapshot is NonNullable<typeof snapshot> => Boolean(snapshot))
  const latestKstDate = availableDates.at(-1) || getKstDate(new Date().toISOString())
  const availableYears = [...new Set(availableDates.map((availableDate) => availableDate.slice(0, 4)))].sort().reverse()
  const yearOptions = availableYears.length ? availableYears : [latestKstDate.slice(0, 4)]
  const selectedYear = year && yearOptions.includes(year) ? year : latestKstDate.slice(0, 4)
  const monthNumber = Number(month)
  const selectedMonth = month && Number.isInteger(monthNumber) && monthNumber >= 1 && monthNumber <= 12 ? String(monthNumber).padStart(2, "0") : latestKstDate.slice(5, 7)
  const dailyPeriod = `${selectedYear}-${selectedMonth}`
  const dailySnapshots = allDailySnapshots.filter((snapshot) => getKstDate(snapshot.observedAt).startsWith(dailyPeriod))
  const displayedSnapshots = historyMode === "daily" ? dailySnapshots : daySnapshots
  const minDate = availableDates[0] || undefined
  const maxDate = availableDates.at(-1) || undefined
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  const formatDelta = (current: number | null, previous: number | null | undefined) => {
    if (current == null || previous == null || previous === undefined) return "—"
    const delta = current - previous
    return delta > 0 ? `+${formatNumber(delta)}` : formatNumber(delta)
  }

  return (
    <div className="shell">
      <Sidebar active="videos" />
      <main className="main">
        <header className="topbar">
          <div>
            <div className="eyebrow">Library / video history</div>
            <h1>{history.video.title || history.video.youtubeVideoId}</h1>
            <p className="lede">Hourly performance snapshots saved from your collection runs. Times shown in KST.</p>
          </div>
          <div className="actions">
            <a className="button secondary" href={`https://www.youtube.com/watch?v=${history.video.youtubeVideoId}`} target="_blank" rel="noreferrer">Open on YouTube</a>
          </div>
        </header>

        <section className="video-detail-hero">
          <img src={`https://i.ytimg.com/vi/${history.video.youtubeVideoId}/hqdefault.jpg`} alt="" />
          <div><span>{history.video.channelName || "Channel unavailable"}</span><span className="video-detail-playlists">{history.video.playlists || "Unassigned"}</span></div>
        </section>

        <section className="metric-grid">
          <article className="metric-card"><span>Views</span><strong>{latest?.viewCount == null ? "—" : formatNumber(latest.viewCount)}</strong></article>
          <article className="metric-card"><span>Likes</span><strong>{latest?.likeCount == null ? "—" : formatNumber(latest.likeCount)}</strong></article>
          <article className="metric-card"><span>Comments</span><strong>{latest?.commentCount == null ? "—" : formatNumber(latest.commentCount)}</strong></article>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">{historyMode === "daily" ? "Daily history" : "Hourly history"}</h2>
              <span className="panel-meta">{historyMode === "daily" ? `${dailySnapshots.length} daily baselines` : `${daySnapshots.length} snapshots for ${selectedDate || "selected day"}`}</span>
            </div>
            <div className="history-controls">
              <nav className="history-mode" aria-label="History view">
                <a className={historyMode === "hourly" ? "active" : ""} href={`?date=${selectedDate}&mode=hourly`}>Hourly</a>
                <a className={historyMode === "daily" ? "active" : ""} href={`?year=${selectedYear}&month=${selectedMonth}&mode=daily`}>Daily</a>
              </nav>
              {historyMode === "hourly" ? <form className="history-calendar" method="get">
                <input type="hidden" name="mode" value="hourly" />
                <label htmlFor="history-date">Calendar day (KST)</label>
                <input id="history-date" name="date" type="date" defaultValue={selectedDate} min={minDate} max={maxDate} />
                <button className="button secondary" type="submit">View day</button>
              </form> : <form className="history-calendar" method="get">
                <input type="hidden" name="mode" value="daily" />
                <div className="history-field">
                  <label htmlFor="history-year">Year</label>
                  <select id="history-year" name="year" defaultValue={selectedYear}>
                    {yearOptions.map((availableYear) => <option key={availableYear} value={availableYear}>{availableYear}</option>)}
                  </select>
                </div>
                <div className="history-field">
                  <label htmlFor="history-month">Month</label>
                  <select id="history-month" name="month" defaultValue={selectedMonth}>
                    {monthNames.map((monthName, index) => <option key={monthName} value={String(index + 1).padStart(2, "0")}>{monthName}</option>)}
                  </select>
                </div>
                <button className="button secondary" type="submit">View month</button>
              </form>}
            </div>
          </div>
          {displayedSnapshots.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Observed</th><th>Views</th><th>Views change</th><th>Likes</th><th>Likes change</th><th>Comments</th><th>Comments change</th></tr></thead>
                <tbody>{displayedSnapshots.map((snapshot, index) => { const previous = displayedSnapshots[index + 1]; return <tr key={snapshot.observedAt}><td>{formatDateTime(snapshot.observedAt)}</td><td>{snapshot.viewCount == null ? "—" : formatNumber(snapshot.viewCount)}</td><td className={snapshot.viewCount != null && previous?.viewCount != null && snapshot.viewCount - previous.viewCount > 0 ? "delta-positive" : snapshot.viewCount != null && previous?.viewCount != null && snapshot.viewCount - previous.viewCount < 0 ? "delta-negative" : "delta-neutral"}>{formatDelta(snapshot.viewCount, previous?.viewCount)}</td><td>{snapshot.likeCount == null ? "—" : formatNumber(snapshot.likeCount)}</td><td className={snapshot.likeCount != null && previous?.likeCount != null && snapshot.likeCount - previous.likeCount > 0 ? "delta-positive" : snapshot.likeCount != null && previous?.likeCount != null && snapshot.likeCount - previous.likeCount < 0 ? "delta-negative" : "delta-neutral"}>{formatDelta(snapshot.likeCount, previous?.likeCount)}</td><td>{snapshot.commentCount == null ? "—" : formatNumber(snapshot.commentCount)}</td><td className={snapshot.commentCount != null && previous?.commentCount != null && snapshot.commentCount - previous.commentCount > 0 ? "delta-positive" : snapshot.commentCount != null && previous?.commentCount != null && snapshot.commentCount - previous.commentCount < 0 ? "delta-negative" : "delta-neutral"}>{formatDelta(snapshot.commentCount, previous?.commentCount)}</td></tr> })}</tbody>
              </table>
            </div>
          ) : <div className="empty">{historyMode === "daily" ? "No daily snapshots have been saved yet." : "No hourly snapshots were saved for this day."}</div>}
        </section>
      </main>
    </div>
  )
}
