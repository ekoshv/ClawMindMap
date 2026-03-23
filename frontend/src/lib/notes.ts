export type NoteSections = {
  summary: string
  tasks: string
  references: string
  details: string
}

export const defaultNoteSections = (): NoteSections => ({
  summary: '',
  tasks: '- [ ] ',
  references: '- Label | https://',
  details: '',
})

const MARKERS = ['Summary', 'Tasks', 'References', 'Details'] as const

export function parseNoteSections(content: string): NoteSections {
  if (!content.trim()) return defaultNoteSections()

  const getSection = (label: (typeof MARKERS)[number]) => {
    const pattern = new RegExp(`## ${label}\\n([\\s\\S]*?)(?=\\n## (?:${MARKERS.join('|')})\\n|$)`, 'm')
    return content.match(pattern)?.[1]?.trim() ?? ''
  }

  const parsed: NoteSections = {
    summary: getSection('Summary'),
    tasks: getSection('Tasks'),
    references: getSection('References'),
    details: getSection('Details'),
  }

  const hasMarkers = MARKERS.some((name) => content.includes(`## ${name}`))
  if (!hasMarkers) {
    return {
      ...defaultNoteSections(),
      details: content.trim(),
    }
  }

  return {
    summary: parsed.summary,
    tasks: parsed.tasks || '- [ ] ',
    references: parsed.references || '- Label | https://',
    details: parsed.details,
  }
}

export function serializeNoteSections(sections: NoteSections): string {
  return [
    `## Summary\n${sections.summary.trim()}`,
    `## Tasks\n${sections.tasks.trim()}`,
    `## References\n${sections.references.trim()}`,
    `## Details\n${sections.details.trim()}`,
  ].join('\n\n').trim() + '\n'
}
