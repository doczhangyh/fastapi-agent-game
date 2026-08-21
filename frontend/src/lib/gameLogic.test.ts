import { describe, expect, it } from 'vitest'
import { canConnect, emptyTicBoard, getTicWinner, nextSnake } from './gameLogic'

describe('game logic', () => {
  it('detects tic-tac-toe winner and draw', () => {
    expect(getTicWinner(['X', 'X', 'X', null, null, null, null, null, null])).toBe('X')
    expect(getTicWinner(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'])).toBe('draw')
    expect(getTicWinner(emptyTicBoard())).toBeNull()
  })

  it('moves snake and grows when food is eaten', () => {
    const result = nextSnake([{ x: 1, y: 1 }], { x: 1, y: 0 }, { x: 2, y: 1 })
    expect(result.ate).toBe(true)
    expect(result.next).toHaveLength(2)
  })

  it('connects adjacent matching link-link tiles', () => {
    expect(canConnect([['🍎', '🍎']], { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(true)
  })
})
