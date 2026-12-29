// «Проверить» в «Фотостудии»: вопросы из check-questions.txt и ответы на них.

export interface PhotoCheck {
  question: string
  yes: boolean
  reason: string
}

/** Вопрос на строку; пустые строки, строки с # и номера в начале («1.», «2)») отбрасываются. */
export function parseQuestions(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.replace(/^\d+[.)]\s*/, ''))
    .filter(Boolean)
}

/** Ответ модели — JSON {"answers":[{"answer":"да","reason":"…"}]} по порядку вопросов. null, если он не такой. */
export function parseChecks(reply: string, questions: string[]): PhotoCheck[] | null {
  let answers: unknown
  try {
    answers = (JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1)) as { answers?: unknown }).answers
  } catch {
    return null
  }
  if (!Array.isArray(answers) || answers.length !== questions.length) return null

  const checks: PhotoCheck[] = []
  for (const [index, item] of answers.entries()) {
    const { answer, reason } = (item ?? {}) as { answer?: unknown; reason?: unknown }
    const word = typeof answer === 'string' ? answer.trim().toLowerCase() : ''
    if ((word !== 'да' && word !== 'нет') || typeof reason !== 'string' || !reason.trim()) return null
    checks.push({ question: questions[index], yes: word === 'да', reason: reason.trim() })
  }
  return checks
}
