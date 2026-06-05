export async function generateAdvisorNarrative({ dataset, analysis, question }) {
  if (!process.env.OPENAI_API_KEY) {
    return {
      configured: false,
      answer:
        'OpenAI is not configured. Set OPENAI_API_KEY to enable natural-language AI advisor responses.',
    }
  }

  const model = process.env.OPENAI_MODEL || 'gpt-5.4-mini'
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: 'system',
          content:
            'You are a retail decision intelligence advisor. Give concise, executive-ready recommendations grounded only in the provided analytics JSON. Do not invent data.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            question:
              question ||
              'Summarize the business situation and give the top decisions the CEO should consider.',
            dataset,
            analysis,
          }),
        },
      ],
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`OpenAI request failed: ${response.status} ${text}`)
  }

  const data = await response.json()
  const answer =
    data.output_text ||
    data.output
      ?.flatMap((item) => item.content ?? [])
      .map((content) => content.text)
      .filter(Boolean)
      .join('\n') ||
    'No advisor text returned.'

  return { configured: true, model, answer }
}
