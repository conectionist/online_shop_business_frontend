import { describe, expect, test } from 'vitest'
import { escapeHtml } from '../escapeHtml'

describe('escapeHtml', () => {
  test('escapes every character that has a meaning in HTML', () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;'
    )
  })

  test('escapes text that is already escaped once more, so it shows as it was typed', () => {
    expect(escapeHtml('&lt;b&gt;')).toBe('&amp;lt;b&amp;gt;')
  })

  test('leaves ordinary text and line breaks alone', () => {
    expect(escapeHtml('Ștefan, 2 x Pâine (20 RON)\nMulțumesc!')).toBe('Ștefan, 2 x Pâine (20 RON)\nMulțumesc!')
  })
})
