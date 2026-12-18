import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import floors from './floors.json'
import { trace } from './routes'

const upper = floors[1]
const plan = 'matrix(6 2.3 -3.6 3.85 160 450)'
// Project the same hallway vertices as the printable map into the tilted plan.
function project([x, y]: number[]) {
  return [160 + 6 * x + 3.6 * y, 450 + 2.3 * x - 3.85 * y]
}
const path = trace('D44', 'D66').filter((s) => s.kind === 'walk')
const start = project(path[0].a)
const points = [start, ...path.map((s) => project(s.b))]
const finish = points[points.length - 1]
const route = 'M' + points.join(' L')

export default function Flight() {
  const [run, replay] = useState(0)
  return (
    <figure className="flight">
      <svg viewBox="-52 -57 764 632" aria-hidden="true">
        <defs>
          <linearGradient id="walls" x2="1" y2=".55">
            <stop stopColor="#444bb7" />
            <stop offset=".52" stopColor="#8487ff" />
            <stop offset="1" stopColor="#4498de" />
          </linearGradient>
          <linearGradient id="roof" x2=".75" y2="1">
            <stop stopColor="#e2f3ff" />
            <stop offset=".6" stopColor="#909fff" />
            <stop offset="1" stopColor="#656cf2" />
          </linearGradient>
          <path id="plate" d={upper.base} transform="translate(-.44 -.48)" />
          <path id="blocks" d={upper.rooms} fillRule="evenodd" />
          <pattern
            id="lattice"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 6V0H6"
              stroke="#93bcff"
              opacity=".42"
              fill="none"
              strokeWidth=".13"
            />
          </pattern>
        </defs>
        <g transform={plan}>
          <circle
            cx="0"
            cy="-39"
            r="52"
            fill="url(#lattice)"
            stroke="#8199ff"
            strokeOpacity=".38"
            strokeWidth=".15"
          />
          <circle
            cx="0"
            cy="-39"
            r="55"
            fill="none"
            stroke="#90baff"
            strokeDasharray=".15 1.38"
            strokeWidth=".9"
          />
        </g>
        <g strokeLinejoin="round" transform={plan}>
          {[36, 32, 30, 26, 22, 18, 14, 10, 6, 2, 0].map((z) => (
            <use
              key={z}
              href="#plate"
              transform={`translate(${0.119 * z} ${0.191 * z})`}
              fill={z === 0 ? '#202459' : z === 32 ? '#7dfbff' : '#25246a'}
              stroke={z === 0 ? '#a9bfff' : z === 32 ? '#7dfbff' : '#545fc7'}
              strokeWidth=".32"
            />
          ))}
          {[11, 8, 5, 2, 0].map((z) => (
            <use
              key={z}
              href="#blocks"
              transform={`translate(${-0.115 * z} ${-0.191 * z})`}
              fill={z === 11 ? 'url(#roof)' : 'url(#walls)'}
              stroke={z === 11 ? '#dae5ff' : '#373e99'}
              strokeWidth=".24"
            />
          ))}
          <path
            d={upper.Mezzanine}
            fill="#5be6ee"
            stroke="#acffff"
            strokeWidth=".28"
            transform="translate(-1.27 -2.1)"
          />
        </g>
        <g key={run}>
          <g fill="none" strokeLinejoin="round" strokeLinecap="round">
            <path d={route} stroke="#060e37" strokeWidth="17" />
            <path d={route} stroke="#c3ff45" opacity=".5" strokeWidth="8" />
            <path
              className="trace"
              d={route}
              pathLength="1"
              stroke="#ceff48"
              strokeWidth="9"
            />
          </g>
          <g transform={`translate(${start})`}>
            <circle r="13" fill="white" stroke="#242a68" strokeWidth="5" />
            <circle r="6" fill="#433feb" />
            <path d="M0 -12V-60" stroke="white" strokeWidth="2" />
            <rect x="-46" y="-98" width="92" height="42" rx="12" fill="white" />
            <text
              y="-69"
              textAnchor="middle"
              fontSize="23"
              fontWeight="800"
              fill="#151838"
            >
              D44
            </text>
          </g>
          <g transform={`translate(${finish})`}>
            <ellipse
              className="ping"
              rx="24"
              ry="14"
              fill="none"
              stroke="#cbff49"
              strokeWidth="3"
            />
            <ellipse rx="11" ry="7" fill="#ceff48" />
            <g className="beacon">
              <path
                d="M0 -7 Q-34 -39 -34 -59 A34 34 0 1 1 34 -59 Q34 -39 0 -7"
                fill="#ceff48"
                stroke="#1b2047"
                strokeWidth="4"
              />
              <circle cy="-59" r="13" fill="#121636" />
              <rect
                x="-46"
                y="-145"
                width="92"
                height="42"
                rx="12"
                fill="#ceff48"
              />
              <text
                y="-116"
                textAnchor="middle"
                fontSize="23"
                fontWeight="800"
                fill="#151838"
              >
                D66
              </text>
            </g>
          </g>
        </g>
      </svg>
      <figcaption>
        Upper floor · D44 → D66{' '}
        <button onClick={() => replay(run + 1)}>
          <RotateCcw /> Replay
        </button>
      </figcaption>
    </figure>
  )
}
