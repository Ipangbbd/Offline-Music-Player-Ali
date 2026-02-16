import { useEffect, useRef, useState, useMemo } from "react"
import { Play, Pause, SkipBack, SkipForward, Repeat, Shuffle, Download, CloudUpload, Music, Disc, Clock, RotateCcw, RotateCw, Menu, X, ListMusic } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { getLyrics } from "../utils/lyricsConnector"
type Mood = "all" | "sad" | "energy" | "power" | "euphoria"
interface Track {
    id: string
    title: string
    artist: string
    duration: string
    url: string
    remoteUrl: string
    image?: string
    cached?: boolean
    progress?: number
}
interface ManifestTrack {
    id: string
    title: string
    artist: string
    filename: string
    image?: string
}
const LOCAL_KEY = (m: Mood) => `playerTracks_${m}`
const SETTINGS_KEY = "playerSettings"
const ft = (t: number) => {
    if (!t || isNaN(t)) return "0:00"
    const m = Math.floor(t / 60)
    const s = Math.floor(t % 60)
    return `${m}:${String(s).padStart(2, "0")}`
}
const moodFolders: Record<Mood, string[]> = {
    all: ["/music", "/music2"],
    sad: ["/music"],
    energy: ["/music2"],
    power: ["/music2"],
    euphoria: ["/music2"],
}
const moods: { id: Mood; icon: string; label: string }[] = [
    { id: "all", icon: "♪", label: "All" },
    { id: "sad", icon: ":'(", label: "Sad" },
    { id: "energy", icon: "Ἒ", label: "Energy" },
    { id: "power", icon: "OwO", label: "Power" },
    { id: "euphoria", icon: "(´◡`)", label: "Euphoria" },
]
export const MusicPlayer = () => {
    const [mood, setMood] = useState<Mood>("all")
    const [tracks, setTracks] = useState<Track[]>([])
    const [il, setIL] = useState(true)
    const [lc, setLC] = useState(0)
    const [tc, setTC] = useState(0)
    const [ct, setCT] = useState(0)
    const [ip, setIP] = useState(false)
    const [sh, setSH] = useState(false)
    const [lp, setLP] = useState(false)
    const [tm, setTM] = useState(0)
    const [du, setDU] = useState(0)
    const [bf, setBF] = useState(0)
    const [sm, setSM] = useState(false) // sidebar mobile
    const [currentTime, setCurrentTime] = useState(new Date())
    const [lyrics, setLyrics] = useState<string>("Loading lyrics...")
    const ar = useRef<HTMLAudioElement | null>(null)
    const fr = useRef<HTMLInputElement | null>(null)
    const or = useRef<string | null>(null)
    const getCache = async (u: string) => {
        if (!("caches" in window)) return null
        try {
            const c = await caches.open("music-player-cache-v1")
            const r = await c.match(u)
            if (!r) return null
            const b = await r.blob()
            return URL.createObjectURL(b)
        } catch {
            return null
        }
    }
    const cacheTrack = async (u: string, setProg: (n: number) => void) => {
        const c = await caches.open("music-player-cache-v1")
        const r = await fetch(u)
        if (!r.ok) throw 0
        const reader = r.body!.getReader()
        let rec = new Uint8Array()
        let len = Number(r.headers.get("Content-Length") || 0)
        let got = 0
        for (; ;) {
            const { done, value } = await reader.read()
            if (done) break
            got += value.length
            let tmp = new Uint8Array(rec.length + value.length)
            tmp.set(rec)
            tmp.set(value, rec.length)
            rec = tmp
            setProg(Math.floor((got / len) * 100))
        }
        const blob = new Blob([rec])
        await c.put(u, new Response(blob))
        return URL.createObjectURL(blob)
    }
    useEffect(() => {
        setIL(true)
            ; (async () => {
                try {
                    const s = localStorage.getItem(LOCAL_KEY(mood))
                    if (s) {
                        const p: Track[] = JSON.parse(s)
                        const rh = await Promise.all(
                            p.map(async (t) => {
                                if (t.cached) {
                                    const o = await getCache(t.remoteUrl)
                                    if (o) return { ...t, url: o, cached: true }
                                }
                                return { ...t, url: t.remoteUrl, cached: false }
                            })
                        )
                        setTracks(rh)
                        setTC(rh.length)
                        setLC(rh.length)
                        setIL(false)
                        return
                    }
                    const folders = moodFolders[mood]
                    let allTracks: Track[] = []
                    for (const bp of folders) {
                        try {
                            const rs = await fetch(`${bp}/manifest.json`)
                            if (!rs.ok) continue
                            const mf: ManifestTrack[] = await rs.json()
                            const folderTracks: Track[] = mf.map((m) => ({
                                id: `${bp}-${m.id}`,
                                title: m.title,
                                artist: m.artist,
                                duration: "0:00",
                                remoteUrl: `${bp}/${m.filename}`,
                                url: `${bp}/${m.filename}`,
                                image: m.image ? `${bp}/${m.image}` : undefined,
                                cached: false,
                                progress: 0,
                            }))
                            allTracks = [...allTracks, ...folderTracks]
                        } catch {
                            continue
                        }
                    }
                    setTC(allTracks.length)
                    const c = await caches.open("music-player-cache-v1")
                    for (let i = 0; i < allTracks.length; i++) {
                        if (await c.match(allTracks[i].remoteUrl)) allTracks[i].cached = true
                        setLC(i + 1)
                    }
                    setTracks(allTracks)
                    localStorage.setItem(
                        LOCAL_KEY(mood),
                        JSON.stringify(allTracks.map(({ url, progress, ...k }) => k))
                    )
                } catch {
                    setTracks([])
                } finally {
                    setIL(false)
                }
            })()
        setLC(0)
    }, [mood])
    useEffect(() => {
        localStorage.setItem(
            LOCAL_KEY(mood),
            JSON.stringify(tracks.map(({ url, progress, ...k }) => k))
        )
    }, [tracks, mood])
    useEffect(() => {
        try {
            const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}")
            if (s.ct !== undefined) setCT(s.ct)
            if (s.ip !== undefined) setIP(s.ip)
            if (s.sh !== undefined) setSH(s.sh)
            if (s.lp !== undefined) setLP(s.lp)
        } catch { }
    }, [])
    useEffect(() => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ct, ip, sh, lp }))
    }, [ct, ip, sh, lp])
    useEffect(() => {
        const a = ar.current
        if (!a) return
        const t = tracks[ct]
        if (!t) return
            ; (async () => {
                if (or.current) try { URL.revokeObjectURL(or.current) } catch { }
                if (t.cached) {
                    const o = await getCache(t.remoteUrl)
                    if (o) {
                        a.src = o
                        or.current = o
                    } else a.src = t.remoteUrl
                } else a.src = t.remoteUrl
                a.load()
                if (ip) a.play().catch(() => { })
            })()
    }, [ct, tracks])
    useEffect(() => {
        const a = ar.current
        if (!a) return
        let lastUpdate = 0
        const ot = () => {
            const now = Date.now()
            if (now - lastUpdate > 250) {
                setTM(a.currentTime)
                lastUpdate = now
            }
        }
        const lm = () => setDU(a.duration || 0)
        const pr = () => {
            if (a.duration > 0 && a.buffered.length > 0) {
                let end = 0
                for (let i = 0; i < a.buffered.length; i++) {
                    if (a.buffered.start(i) <= a.currentTime && a.buffered.end(i) >= a.currentTime) {
                        end = a.buffered.end(i)
                        break
                    }
                }
                if (end === 0 && a.buffered.length > 0) end = a.buffered.end(a.buffered.length - 1)
                setBF((end / a.duration) * 100)
            }
        }
        const ed = () => {
            if (lp) {
                a.currentTime = 0
                a.play()
                return
            }
            if (sh) setCT(Math.floor(Math.random() * tracks.length))
            else setCT((p) => (p + 1) % tracks.length)
        }
        a.addEventListener("timeupdate", ot)
        a.addEventListener("loadedmetadata", lm)
        a.addEventListener("progress", pr)
        a.addEventListener("ended", ed)
        return () => {
            a.removeEventListener("timeupdate", ot)
            a.removeEventListener("loadedmetadata", lm)
            a.removeEventListener("progress", pr)
            a.removeEventListener("ended", ed)
        }
    }, [lp, sh, tracks.length])
    useEffect(() => {
        const a = ar.current
        if (!a) return
        ip ? a.play().catch(() => { }) : a.pause()
    }, [ip])
    useEffect(() => {
        const fetchLyrics = async () => {
            const currentTrack = tracks[ct]
            if (currentTrack) {
                console.log("Fetching lyrics for:", currentTrack.id)
                setLyrics("Loading lyrics...")
                const l = await getLyrics(currentTrack.id)
                setLyrics(l)
            } else {
                setLyrics("Select a song to see lyrics")
            }
        }
        fetchLyrics()
    }, [ct, tracks])
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(new Date())
        }, 1000)
        return () => clearInterval(interval)
    }, [])
    const fp = () => {
        if (!tracks.length) return toast.error("No songs")
        setIP((p) => !p)
    }
    const nx = () => {
        if (!tracks.length) return
        if (sh) setCT(Math.floor(Math.random() * tracks.length))
        else setCT((p) => (p + 1) % tracks.length)
        setIP(true)
    }
    const pv = () => {
        if (!tracks.length) return
        const a = ar.current
        if (a && a.currentTime > 3) a.currentTime = 0
        else setCT((p) => (p - 1 + tracks.length) % tracks.length)
        setIP(true)
    }
    const sk = (amt: number) => {
        if (!ar.current) return
        ar.current.currentTime = Math.max(0, Math.min(ar.current.currentTime + amt, du))
    }
    const se = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!ar.current || !du) return
        const r = e.currentTarget.getBoundingClientRect()
        const x = e.clientX - r.left
        const p = Math.max(0, Math.min(x / r.width, 1))
        ar.current.currentTime = p * du
    }
    const dl = async (i: number) => {
        const t = tracks[i]
        if (!t) return
        if (t.cached) {
            toast.success("Already cached")
            return
        }
        try {
            setTracks((p) => p.map((x, j) => (j === i ? { ...x, progress: 1 } : x)))
            const obj = await cacheTrack(t.remoteUrl, (n) =>
                setTracks((p) => p.map((x, j) => (j === i ? { ...x, progress: n } : x)))
            )
            const a = new Audio(obj)
            await new Promise((r) => a.addEventListener("loadedmetadata", () => r(null)))
            const d = ft(a.duration || 0)
            setTracks((p) =>
                p.map((x, j) => (j === i ? { ...x, cached: true, url: obj, duration: d, progress: 100 } : x))
            )
            toast.success("Saved")
        } catch {
            toast.error("Failed")
        }
    }
    const up = async (f: FileList | File[]) => {
        if (!f) return
        const a = []
        for (const x of Array.from(f as FileList) as File[]) {
            if (!x.type.startsWith("audio/")) continue
            const b = await new Promise<string>((r) => {
                const rd = new FileReader()
                rd.onload = () => r(rd.result as string)
                rd.readAsDataURL(x)
            })
            const t = new Audio(b)
            await new Promise((r) => t.addEventListener("loadedmetadata", () => r(null)))
            a.push({
                id: `${Date.now()}-${x.name}`,
                title: x.name.replace(/\.[^/.]+$/, ""),
                artist: "Unknown",
                duration: ft(t.duration || 0),
                remoteUrl: b,
                url: b,
                cached: true,
            })
        }
        if (!a.length) return toast.error("Audio only")
        setTracks((p) => [...p, ...a])
        toast.success(`Added ${a.length}`)
    }
    const cur = tracks[ct]
    const progress = du > 0 ? (tm / du) * 100 : 0
    return (
        <div className="flex flex-col h-screen bg-black text-white font-sans overflow-hidden">
            {/* Mobile Header */}
            <header className="lg:hidden flex items-center justify-between p-4 bg-[#121212] border-b border-white/5 z-50">
                <div className="flex items-center gap-2">
                    <span className="font-bold text-lg tracking-tight">Ali's Player</span>
                </div>
                <button
                    onClick={() => setSM(!sm)}
                    className="p-2 text-[#b3b3b3] hover:text-white"
                >
                    {sm ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
            </header>

            {/* Main Content Area */}
            <div className="flex flex-1 overflow-hidden p-0 lg:p-2 gap-0 lg:gap-2 relative">
                {/* Left Sidebar - Library/Moods */}
                <aside className={`
                    fixed inset-0 z-40 lg:relative lg:inset-auto lg:z-auto
                    w-full sm:w-72 lg:w-64 flex flex-col gap-2 
                    transition-transform duration-300 ease-in-out
                    ${sm ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
                `}>
                    <div className="bg-[#121212] lg:rounded-lg p-6 flex flex-col h-full border-r lg:border-r-0 border-white/5">
                        <div className="hidden lg:flex items-center gap-2 mb-8 px-2">
                            <span className="font-bold text-xl tracking-tight">Ali's Music Player</span>
                        </div>

                        <div className="flex items-center justify-between mb-4 lg:hidden">
                            <h3 className="text-[#b3b3b3] text-xs font-bold uppercase tracking-widest px-2">Moods</h3>
                            <button onClick={() => setSM(false)}><X className="w-5 h-5 text-[#b3b3b3]" /></button>
                        </div>
                        <h3 className="hidden lg:block text-[#b3b3b3] text-xs font-bold mb-4 uppercase tracking-widest px-2">Moods</h3>
                        <div className="space-y-1">
                            {moods.map((m) => (
                                <button
                                    key={m.id}
                                    onClick={() => setMood(m.id)}
                                    className={`flex items-center gap-4 w-full px-3 py-2.5 rounded-md transition-all group ${mood === m.id
                                        ? "bg-[#282828] text-white"
                                        : "text-[#b3b3b3] hover:text-white hover:bg-[#1a1a1a]"
                                        }`}
                                >
                                    <span className="text-xl group-hover:scale-110 transition-transform">{m.icon}</span>
                                    <span className="font-medium">{m.label}</span>
                                </button>
                            ))}
                        </div>

                        <div className="mt-8 pt-8 border-t border-white/5 space-y-4">
                            <div className="px-2">
                                <div className="text-[#b3b3b3] text-[10px] font-bold uppercase tracking-widest mb-3">System Stat</div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-[#b3b3b3]">Time</span>
                                    <span className="font-mono">{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                            </div>

                            <div
                                className="mx-2 p-4 rounded-xl bg-gradient-to-br from-[#1DB954]/10 to-transparent border border-[#1DB954]/20 cursor-pointer hover:from-[#1DB954]/20 transition-all group"
                                onClick={() => fr.current?.click()}
                            >
                                <CloudUpload className="w-6 h-6 text-[#1DB954] mb-2 group-hover:bounce" />
                                <div className="font-bold text-sm">Upload MP3</div>
                                <div className="text-[10px] text-[#b3b3b3] mt-1">
                                    {il && tc > 0 ? `Loading ${lc}/${tc}...` : "Drop files here"}
                                </div>
                            </div>
                        </div>
                    </div>
                </aside>

                {/* Center - Playlist & Upload */}
                <main className="flex-1 bg-gradient-to-b from-[#1e1e1e] to-[#121212] lg:rounded-lg overflow-y-auto custom-scrollbar flex flex-col">
                    <div className="p-4 lg:p-8 pb-4 flex flex-col sm:flex-row items-center sm:items-end gap-6 bg-gradient-to-b from-[#1DB954]/20 to-transparent">
                        <div className="w-40 h-40 sm:w-52 sm:h-52 shadow-2xl rounded-lg bg-gradient-to-br from-[#282828] to-[#121212] flex items-center justify-center overflow-hidden shrink-0 relative group">
                            {cur?.image ? (
                                <img src={cur.image} alt={cur.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                            ) : (
                                <Music className="w-16 sm:w-20 h-16 sm:h-20 text-[#282828]" />
                            )}
                            {/* Animated Audio Bars - Integrated Detail */}
                            {ip && (
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center gap-1">
                                    {[...Array(8)].map((_, i) => (
                                        <div
                                            key={i}
                                            className="w-1 bg-[#1DB954] rounded-full transition-all duration-150"
                                            style={{
                                                height: `${30 + Math.sin((tm * 10 + i) / 2) * 40 + Math.random() * 20}%`,
                                            }}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="flex flex-col gap-2 text-center sm:text-left min-w-0 w-full">
                            <span className="text-xs font-bold uppercase tracking-tighter">Now Playing</span>
                            <h1 className="text-3xl sm:text-5xl lg:text-7xl font-black tracking-tighter mb-2 sm:mb-4 truncate w-full">{cur?.title || 'Select a Song'}</h1>
                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1 text-sm font-medium">
                                <span className="text-[#1DB954] hover:underline cursor-pointer">{cur?.artist || 'Unknown Artist'}</span>
                                <span className="text-[#b3b3b3]">• {tracks.length} songs</span>
                                <span className="text-[#b3b3b3]">• {ft(tm)} / {cur?.duration || "0:00"}</span>
                            </div>
                        </div>
                    </div>

                    <div className="p-4 lg:p-8 pt-0">
                        <div className="flex items-center justify-center sm:justify-start gap-4 sm:gap-8 mb-6 sm:mb-8 py-4">
                            <button
                                onClick={fp}
                                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1DB954] hover:bg-[#1ed760] transition-all flex items-center justify-center text-black shadow-lg hover:scale-105 active:scale-95"
                            >
                                {ip ? <Pause className="fill-current w-5 h-5 sm:w-6 sm:h-6" /> : <Play className="fill-current w-5 h-5 sm:w-6 sm:h-6 ml-1" />}
                            </button>
                            <Shuffle
                                className={`w-6 h-6 sm:w-8 sm:h-8 cursor-pointer transition-colors ${sh ? "text-[#1DB954]" : "text-[#b3b3b3] hover:text-white"}`}
                                onClick={() => {
                                    setSH(!sh)
                                    toast.success(sh ? "Shuffle off" : "Shuffle on")
                                }}
                            />
                            <Download className="w-6 h-6 sm:w-8 sm:h-8 text-[#b3b3b3] hover:text-white cursor-pointer" />
                            <ListMusic
                                className="lg:hidden w-6 h-6 text-[#b3b3b3] hover:text-white cursor-pointer ml-auto"
                                onClick={() => {
                                    const lyricsEl = document.getElementById('lyrics-mobile');
                                    lyricsEl?.scrollIntoView({ behavior: 'smooth' });
                                }}
                            />
                        </div>

                        <div className="w-full">
                            <div className="grid grid-cols-[16px_4fr_3fr_minmax(80px,1fr)] sm:grid-cols-[16px_4fr_3fr_minmax(120px,1fr)] gap-4 px-2 sm:px-4 py-2 border-b border-white/5 text-[#b3b3b3] text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-4">
                                <span>#</span>
                                <span>Title</span>
                                <span className="hidden sm:block">Artist</span>
                                <span className="flex justify-end pr-4 sm:pr-8"><Clock className="w-4 h-4" /></span>
                            </div>

                            <div className="space-y-0.5">
                                {tracks.map((t, i) => (
                                    <div
                                        key={t.id}
                                        onClick={() => {
                                            setCT(i)
                                            setIP(true)
                                            setSM(false)
                                        }}
                                        className={`grid grid-cols-[16px_4fr_3fr_minmax(80px,1fr)] sm:grid-cols-[16px_4fr_3fr_minmax(120px,1fr)] gap-4 px-2 sm:px-4 py-3 rounded-md cursor-pointer transition-colors group ${i === ct
                                            ? "bg-white/10"
                                            : "hover:bg-white/5"
                                            }`}
                                    >
                                        <div className="flex items-center text-sm font-medium">
                                            {i === ct && ip ? (
                                                <div className="w-3 h-3 bg-[#1DB954] rounded-full animate-pulse" />
                                            ) : (
                                                <span className={`${i === ct ? 'text-[#1DB954]' : 'text-[#b3b3b3] text-xs group-hover:hidden'}`}>{i + 1}</span>
                                            )}
                                            {i !== ct && <Play className="w-3 h-3 text-white hidden group-hover:block fill-current" />}
                                        </div>

                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-10 h-10 rounded bg-[#282828] flex items-center justify-center shrink-0 overflow-hidden">
                                                {t.image ? <img src={t.image} className="w-full h-full object-cover" /> : <Music className="w-4 h-4 text-[#b3b3b3]" />}
                                            </div>
                                            <div className="truncate">
                                                <div className={`font-medium text-sm truncate ${i === ct ? 'text-[#1DB954]' : 'text-white'}`}>{t.title}</div>
                                                <div className="text-xs text-[#b3b3b3] truncate">{t.artist}</div>
                                            </div>
                                        </div>

                                        <div className="hidden sm:flex items-center text-sm text-[#b3b3b3] truncate">{t.artist}</div>

                                        <div className="flex items-center justify-end gap-2 sm:gap-4 pr-0 sm:pr-4">
                                            {!t.cached && t.progress > 0 && (
                                                <div className="hidden sm:block w-16 h-1 bg-white/10 rounded-full overflow-hidden">
                                                    <div className="h-full bg-[#1DB954]" style={{ width: `${t.progress}%` }} />
                                                </div>
                                            )}
                                            <span className="text-[#b3b3b3] text-[10px] sm:text-xs font-medium font-mono">{t.duration}</span>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    dl(i)
                                                }}
                                                className="opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity p-1.5 hover:bg-white/10 rounded-full text-[#b3b3b3] hover:text-white"
                                            >
                                                <Download className="w-3 h-3 sm:w-4 sm:h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Mobile Lyrics Detail Section */}
                        <div id="lyrics-mobile" className="lg:hidden mt-8 p-6 bg-[#121212] rounded-lg">
                            <h3 className="text-white font-bold mb-4 text-xl tracking-tight">Lyrics</h3>
                            <p className="text-[#b3b3b3] text-base font-bold leading-snug whitespace-pre-line">
                                {lyrics}
                            </p>
                        </div>
                    </div>
                </main>

                {/* Right - Lyrics (Desktop) */}
                <aside className="hidden lg:flex w-72 xl:w-80 bg-[#121212] rounded-lg p-8 overflow-hidden flex-col">
                    <h3 className="text-white font-bold mb-6 text-lg tracking-tight">Lyrics</h3>
                    <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
                        <p className="text-[#b3b3b3] text-lg font-bold leading-snug whitespace-pre-line hover:text-white transition-colors duration-500">
                            {lyrics}
                        </p>
                    </div>
                </aside>
            </div>

            {/* Bottom Player Bar */}
            <footer className="h-24 sm:h-28 lg:h-24 bg-black border-t border-white/5 px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 py-4 sm:py-0 z-50">
                {/* Left: Track Info */}
                <div className="flex items-center gap-4 w-full sm:w-[30%] min-w-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded shadow-lg overflow-hidden shrink-0 bg-[#282828] flex items-center justify-center">
                        {cur?.image ? <img src={cur.image} className="w-full h-full object-cover" /> : <Music className="w-6 h-6 text-[#b3b3b3]" />}
                    </div>
                    <div className="truncate flex-1">
                        <div className="text-sm font-bold text-white truncate hover:underline cursor-pointer">{cur?.title || "No Track Selected"}</div>
                        <div className="text-[11px] text-[#b3b3b3] truncate hover:text-white hover:underline cursor-pointer">{cur?.artist || "Unknown Artist"}</div>
                    </div>
                    {/* Compact controls for mobile */}
                    <div className="flex sm:hidden items-center gap-2">
                        <button onClick={fp} className="p-2 text-white">
                            {ip ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current" />}
                        </button>
                    </div>
                </div>

                {/* Center: Controls & Progress Bar */}
                <div className="flex flex-col items-center gap-2 w-full sm:max-w-[40%]">
                    <div className="hidden sm:flex items-center gap-5">
                        <Shuffle
                            className={`w-4 h-4 cursor-pointer transition-colors ${sh ? "text-[#1DB954]" : "text-[#b3b3b3] hover:text-white"}`}
                            onClick={() => setSH(!sh)}
                        />
                        <SkipBack className="w-5 h-5 text-[#b3b3b3] hover:text-white cursor-pointer fill-current" onClick={pv} />

                        <div className="flex items-center gap-3 mx-2">
                            <RotateCcw className="w-4 h-4 text-[#b3b3b3] hover:text-white cursor-pointer" onClick={() => sk(-10)} />
                            <button
                                className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-black hover:scale-105 active:scale-95 transition-all shadow-md group"
                                onClick={fp}
                            >
                                {ip ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                            </button>
                            <RotateCw className="w-4 h-4 text-[#b3b3b3] hover:text-white cursor-pointer" onClick={() => sk(10)} />
                        </div>

                        <SkipForward className="w-5 h-5 text-[#b3b3b3] hover:text-white cursor-pointer fill-current" onClick={nx} />
                        <Repeat
                            className={`w-4 h-4 cursor-pointer transition-colors ${lp ? "text-[#1DB954]" : "text-[#b3b3b3] hover:text-white"}`}
                            onClick={() => setLP(!lp)}
                        />
                    </div>

                    <div className="flex items-center gap-2 w-full group">
                        <span className="text-[9px] sm:text-[10px] text-[#b3b3b3] min-w-[32px] text-right font-mono">{ft(tm)}</span>
                        <div
                            className="flex-1 h-1 bg-[#4d4d4d] rounded-full relative cursor-pointer"
                            onClick={se}
                        >
                            {/* Buffered */}
                            <div className="absolute top-0 left-0 h-full bg-white/10 rounded-full" style={{ width: `${bf}%` }} />
                            {/* Progress */}
                            <div className="absolute top-0 left-0 h-full bg-white sm:group-hover:bg-[#1DB954] rounded-full" style={{ width: `${progress}%` }} />
                            {/* Handle */}
                            <div
                                className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white rounded-full shadow-lg opacity-0 sm:group-hover:opacity-100"
                                style={{ left: `calc(${progress}% - 5px)` }}
                            />
                        </div>
                        <span className="text-[9px] sm:text-[10px] text-[#b3b3b3] min-w-[32px] font-mono">{cur?.duration || "0:00"}</span>
                    </div>
                </div>

                {/* Right: Extra Controls */}
                <div className="hidden sm:flex items-center justify-end gap-6 w-[30%]">
                    <div className="hidden xl:flex flex-col items-end gap-1 px-4 border-r border-white/5">
                        <div className="flex items-center gap-2 text-[10px] text-[#b3b3b3] font-bold uppercase tracking-widest">
                            <Clock className="w-3 h-3" />
                            <span>System</span>
                        </div>
                        <div className="text-xs font-mono text-white">{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                    <div className="flex items-center gap-3 group">
                        <div className="relative">
                            <Disc className={`w-5 h-5 ${ip ? 'animate-spin' : 'text-[#b3b3b3]'}`} style={{ animationDuration: '3s' }} />
                            <div className="absolute inset-0 flex items-center justify-center">
                                <div className="w-1.5 h-1.5 rounded-full bg-black" />
                            </div>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-bold text-[#b3b3b3] uppercase tracking-tighter">Progress</span>
                            <span className="text-[10px] font-black text-[#1DB954]">{Math.round(progress)}%</span>
                        </div>
                    </div>
                </div>
            </footer>

            <input
                ref={fr}
                type="file"
                accept="audio/*"
                multiple
                onChange={(e) => up(e.target.files)}
                className="hidden"
            />
            <audio ref={ar} />

            {/* 
            ========================================================================
            GLASSMORHIC DESIGN (PREVIOUS VERSION) - STORED FOR REFERENCE
            ========================================================================
            
            /*
            <div
                className="hidden fixed bottom-[-100%] left-0 w-full glass-card-system-archived"
                style={{ pointerEvents: 'none', opacity: 0 }}
            >
                <div
                    className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden"
                    style={{
                        backgroundImage: 'url(/img/panorama.jpg)',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundAttachment: 'fixed'
                    }}
                >
                    <div className="absolute inset-0 backdrop-blur-3xl bg-black/40" />
                    <div className="relative z-10 w-full max-w-6xl">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 auto-rows-auto">
                            <div className="glass-card rounded-3xl p-6">
                                <h3 className="text-white/90 text-sm font-semibold mb-4 uppercase tracking-wider">Playlist Moods</h3>
                                <div className="flex flex-wrap gap-3">
                                    {moods.map((m) => (
                                        <button
                                            key={m.id}
                                            onClick={() => setMood(m.id)}
                                            className={`flex flex-col items-center justify-center w-16 h-16 rounded-2xl transition-all ${mood === m.id
                                                ? "bg-white/20 ring-2 ring-white/40"
                                                : "bg-white/5 hover:bg-white/10"
                                                }`}
                                        >
                                            <span className="text-2xl mb-1">{m.icon}</span>
                                            <span className="text-[10px] text-white/70">{m.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="glass-card-strong rounded-3xl p-8 md:col-span-1 lg:col-span-1 md:row-span-2">
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-white/90 text-sm font-semibold uppercase tracking-wider">The Player</h3>
                                    <button className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center">
                                        <div className="w-2 h-2 rounded-full bg-white/50" />
                                    </button>
                                </div>
                                <div className="relative w-full aspect-square mb-6 flex items-center justify-center">
                                    <div className="absolute inset-0 rounded-full border-2 border-primary/30 animate-rotate"
                                        style={{
                                            background: `conic-gradient(from 0deg, hsl(180 80% 60% / 0.3) ${progress}%, transparent ${progress}%)`
                                        }}
                                    />
                                    <div className="absolute inset-4 rounded-full border border-primary/50 animate-pulse-ring" />
                                    <div className="absolute inset-8 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 backdrop-blur-xl flex items-center justify-center overflow-hidden">
                                        <div className="flex items-center justify-center gap-1 h-20">
                                            {[...Array(20)].map((_, i) => (
                                                <div
                                                    key={i}
                                                    className="w-1 bg-white/80 rounded-full transition-all duration-150"
                                                    style={{
                                                        height: ip
                                                            ? `${30 + Math.sin((tm * 10 + i) / 2) * 20 + Math.random() * 20}%`
                                                            : "20%",
                                                    }}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                                        <Music className="w-8 h-8 text-white/40 mb-2" />
                                        <h4 className="text-white font-semibold text-sm mb-1 truncate w-full">
                                            {cur?.title || "No Track"}
                                        </h4>
                                        <p className="text-white/60 text-xs truncate w-full">
                                            {cur?.artist || "Select a song"}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="glass-card rounded-3xl p-6">
                                <div className="flex items-center justify-center gap-4">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => {
                                            setSH((s) => !s)
                                            toast.success(sh ? "Shuffle off" : "Shuffle on")
                                        }}
                                        className={`h-12 w-12 rounded-full ${sh ? "bg-white/20 text-white" : "text-white/60 hover:bg-white/10"
                                            }`}
                                    >
                                        <Shuffle className="w-5 h-5" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={pv}
                                        className="h-12 w-12 rounded-full text-white/80 hover:bg-white/10"
                                    >
                                        <SkipBack className="w-5 h-5" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => sk(-10)}
                                        className="h-10 w-10 rounded-full text-white/60 hover:bg-white/10 relative group"
                                        title="Rewind 10s"
                                    >
                                        <RotateCcw className="w-5 h-5" />
                                        <span className="absolute text-[8px] font-bold top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 mt-0.5">10</span>
                                    </Button>
                                    <Button
                                        size="icon"
                                        onClick={fp}
                                        className="h-16 w-16 rounded-full bg-white/20 hover:bg-white/30 text-white backdrop-blur-xl"
                                    >
                                        {ip ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 ml-1" />}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => sk(10)}
                                        className="h-10 w-10 rounded-full text-white/60 hover:bg-white/10 relative group"
                                        title="Forward 10s"
                                    >
                                        <RotateCw className="w-5 h-5" />
                                        <span className="absolute text-[8px] font-bold top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 mt-0.5">10</span>
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={nx}
                                        className="h-12 w-12 rounded-full text-white/80 hover:bg-white/10"
                                    >
                                        <SkipForward className="w-5 h-5" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => {
                                            setLP((l) => !l)
                                            toast.success(lp ? "Loop off" : "Loop on")
                                        }}
                                        className={`h-12 w-12 rounded-full ${lp ? "bg-white/20 text-white" : "text-white/60 hover:bg-white/10"
                                            }`}
                                    >
                                        <Repeat className="w-5 h-5" />
                                    </Button>
                                </div>
                                <div className="mt-6">
                                    <div
                                        className="w-full h-1.5 bg-white/10 rounded-full cursor-pointer relative overflow-hidden group mb-3"
                                        onClick={se}
                                    >
                                        <div
                                            className="absolute top-0 left-0 h-full bg-white/20 transition-all duration-300"
                                            style={{ width: `${bf}%` }}
                                        />
                                        <div
                                            className="absolute top-0 left-0 h-full bg-primary transition-all duration-150"
                                            style={{ width: `${progress}%` }}
                                        />
                                        <div
                                            className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                                            style={{ left: `calc(${progress}% - 6px)` }}
                                        />
                                    </div>
                                    <div className="flex justify-between items-center text-[10px] text-white/40 font-medium uppercase tracking-widest">
                                        <span>{ft(tm)}</span>
                                        <span className="text-white/60">Now Playing</span>
                                        <span>{cur?.duration || "0:00"}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            */
            }
        </div>
    )
}
