import { describe, expect, it } from 'vitest'
import { avatarColor, avatarSeed } from './avatarColor'

describe('avatarColor', () => {
  it('returns the same color for the same seed after reload-like recomputation', () => {
    const first = avatarColor('emp-0001')
    const second = avatarColor('emp-0001')
    expect(first).toBe(second)
  })

  it('usually assigns different colors to different users', () => {
    const colors = new Set(['Alex Admin', 'Sam Manager', 'Jamie Employee', 'Pat Officer'].map(avatarColor))
    expect(colors.size).toBeGreaterThan(1)
  })

  it('prefers name over id so auth and employee contexts match', () => {
    expect(avatarSeed({ id: 'auth-1', name: 'Alex Admin' })).toBe('alex admin')
    expect(avatarSeed({ id: 'emp-9', firstName: 'Alex', lastName: 'Admin' })).toBe('alex admin')
  })

  it('falls back to email then id when name is missing', () => {
    expect(avatarSeed({ id: 'abc', email: 'Alex@Workfora.com' })).toBe('alex@workfora.com')
    expect(avatarSeed({ id: 'abc' })).toBe('abc')
  })
})
