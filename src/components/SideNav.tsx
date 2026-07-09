import { useEffect, useState } from 'react'

export interface NavSection {
  id: string
  label: string
}

interface Props {
  sections: NavSection[]
}

export default function SideNav({ sections }: Props) {
  const [active, setActive] = useState(sections[0]?.id ?? '')

  useEffect(() => {
    const targets = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null)
    if (!targets.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target.id) setActive(visible[0].target.id)
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: [0, 0.1, 0.25] },
    )

    for (const el of targets) observer.observe(el)
    return () => observer.disconnect()
  }, [sections])

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setActive(id)
  }

  return (
    <nav className="side-nav" aria-label="Dashboard sections">
      <ul>
        {sections.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className={active === s.id ? 'active' : ''}
              onClick={() => scrollTo(s.id)}
              aria-current={active === s.id ? 'true' : undefined}
            >
              {s.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
