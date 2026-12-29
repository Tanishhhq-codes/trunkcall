/** Small moving pictures of what trunkcall does for an AI app, one for each thing you can say. They move only while they are on screen. */
import { useEffect, useRef, useState, type ReactNode } from 'react'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Sets `is-live` while the picture can be seen, and stops its clock otherwise. */
export function Moving({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState(false)
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => {
      setLive(e!.isIntersecting)
      box.current?.querySelectorAll('svg').forEach((s) => (e!.isIntersecting ? s.unpauseAnimations() : s.pauseAnimations()))
    }, { threshold: 0.2 })
    see.observe(box.current!)
    return () => see.disconnect()
  }, [])
  return <div ref={box} className={`tc-move ${live ? 'is-live' : ''}`} aria-hidden>{children}</div>
}

/** Your phone, shaking on the table until it is picked up. */
export const Rings = () => (
  <svg viewBox="0 0 520 300">
    {[0, 1, 2, 3].map((i) => <circle key={i} className="tc-mv-ring" style={{ animationDelay: `${i * -0.65}s` }} cx="260" cy="170" r="70" />)}
    <g className="tc-mv-shake">
      <rect x="186" y="36" width="148" height="300" rx="30" fill="#050a24" stroke="#8ea3ee" strokeWidth="4" />
      <rect x="234" y="50" width="52" height="13" rx="7" fill="#26336b" />
      <text x="260" y="104" textAnchor="middle" fill="#a9b3d9" fontSize="15">Calling you</text>
      <text x="260" y="134" textAnchor="middle" fill="#f7efe0" fontSize="25" fontWeight="640">trunkcall</text>
      <g className="tc-mv-bars">{Array.from({ length: 13 }, (_, i) => <rect key={i} style={{ animationDelay: `${(i % 5) * -0.17}s` }} x={210 + i * 8} y={156} width="4" height="34" rx="2" fill="#ffb91f" />)}</g>
      <circle className="tc-mv-pick" cx="260" cy="244" r="27" fill="#1f8f4e" />
      <path transform="translate(248 232)" d="M13.800 16.600a1 1 0 0 0 1.200-.3l.4-.5a2 2 0 0 1 1.600-.8h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.600l-.5.400a1 1 0 0 0-.3 1.200 14 14 0 0 0 6.400 6.400" fill="#fff" />
    </g>
  </svg>
)

const PINS = [['Sharma Cycle Works', 372, 92], ['City Cycles', 142, 78], ['Andheri Bikes', 408, 200]] as const
/** A sweep over the streets finds three shops, and a line runs to one of them. */
export const Finds = () => (
  <svg viewBox="0 0 520 300" preserveAspectRatio="xMidYMid slice">
    <g fill="none" stroke="#4a5ba8" strokeOpacity=".55" strokeWidth="3"><path d="M-10 60 200 92 530 40M-10 180l240-18 300 30M-10 270l530-26M70-10l36 320M214-10l-22 320M330-10l30 320M462-10l-30 320" /><path strokeWidth="9" d="M-10 120q250 60 540-20" /></g>
    <g className="tc-mv-sweep"><path d="M260 160 260-100A260 260 0 0 1 485 30Z" fill="url(#tc-sweep)" /></g>
    <defs><linearGradient id="tc-sweep" x1="0" y1="0" x2="1" y2=".4"><stop stopColor="#ffb91f" stopOpacity="0" /><stop offset="1" stopColor="#ffb91f" stopOpacity=".45" /></linearGradient></defs>
    <path className="tc-mv-reach" pathLength="1" d="M260 160Q330 190 372 92" />
    <circle cx="260" cy="160" r="13" fill="#f7efe0" /><circle cx="260" cy="160" r="5.500" fill="#0b1030" />
    {PINS.map(([name, x, y], i) => (
      <g key={name} transform={`translate(${x} ${y})`}><g className="tc-mv-pin" style={{ animationDelay: `${i * 0.35}s` }}>
        <circle r="17" fill={i ? '#0b1850' : '#ffb91f'} stroke={i ? '#8ea3ee' : '#ffb91f'} strokeWidth="4" /><circle r="6" fill={i ? '#8ea3ee' : '#0b1030'} />
        <text y="42" textAnchor="middle" fill="#f7efe0" fontSize="17" fontWeight="620" stroke="#10183b" strokeWidth="5" paintOrder="stroke">{name}</text>
      </g></g>
    ))}
  </svg>
)

/** Your exact words, travelling down the wire. */
export const Carries = () => {
  const still = useState(calm)[0], path = 'M92 150C290 78 390 214 540 160S790 88 928 150'
  return (
    <svg viewBox="0 0 1020 300">
      <path d={path} fill="none" stroke="#4a5ba8" strokeWidth="5" /><path id="tc-carry" d={path} transform="translate(0 -14)" fill="none" />
      <path className="tc-mv-pulse" d={path} pathLength="100" />
      <text fill="#ffd98a" fontSize="37" letterSpacing="1.5" fontWeight="620" textAnchor={still ? 'middle' : undefined} dy="-14"><textPath href="#tc-carry" startOffset={still ? '50%' : '-60%'}>{!still && <animate attributeName="startOffset" from="-60%" to="104%" dur="8s" repeatCount="indefinite" />}“I’ll be ten minutes late.”</textPath></text>
      {[[92, 'You'], [928, 'Rahul']].map(([x, who], i) => <g key={who} transform={`translate(${x} 150)`}><circle r="44" fill="#0b1850" stroke={i ? '#ffb91f' : '#8ea3ee'} strokeWidth="7" className={i ? 'tc-mv-heard' : ''} /><circle r="19" fill="#050a24" stroke="#4a5ba8" strokeWidth="5" /><text y="92" textAnchor="middle" fill="#f7efe0" fontSize="32" fontWeight="640">{who}</text></g>)}
    </svg>
  )
}

/** The slip feeds out of the machine, then gets its stamp. */
export const Prints = () => (
  <svg viewBox="0 0 420 300">
    <defs><clipPath id="tc-slot"><rect y="58" width="420" height="250" /></clipPath></defs>
    <g clipPath="url(#tc-slot)"><g className="tc-mv-feed">
      <path d="M70 40h280v214l-14 12-14-12-14 12-14-12-14 12-14-12-14 12-14-12-14 12-14-12-14 12-14-12-14 12-14-12-14 12-14-12-14 12-14-12-14 12-14-12Z" fill="#f6ead2" />
      <g fontFamily="Courier Prime, monospace" fill="#0b1030"><text x="92" y="106" fontSize="19">Full service</text><text x="92" y="146" fontSize="38" fontWeight="700">₹450</text><path d="M92 168h236" stroke="#c9b993" strokeWidth="2" strokeDasharray="6 5" /><text x="92" y="196" fontSize="15.500" fill="#5f5545">“Saade chaar sau.”</text></g>
      <g transform="translate(282 126)"><g className="tc-mv-stamp"><rect x="-43" y="-19" width="86" height="36" rx="4" fill="none" stroke="#1c6239" strokeWidth="4" /><text y="7" textAnchor="middle" fontFamily="Courier Prime, monospace" fontWeight="700" fontSize="22" fill="#1c6239">PAKKA</text></g></g>
    </g></g>
    <rect x="44" y="40" width="332" height="26" rx="13" fill="#26336b" /><rect x="62" y="50" width="296" height="7" rx="3.500" fill="#050a24" />
  </svg>
)
