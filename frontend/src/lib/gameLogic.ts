export type TicMark = 'X' | 'O' | null
export type Coordinate = { x: number; y: number }

export const emptyTicBoard = (): TicMark[] => Array(9).fill(null)

export function getTicWinner(board: TicMark[]): TicMark | 'draw' | null {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ]
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a]
  }
  return board.every(Boolean) ? 'draw' : null
}

export const initialSnake = (): Coordinate[] => [{ x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }]
export const isOpposite = (a: Coordinate, b: Coordinate) => a.x + b.x === 0 && a.y + b.y === 0

export function nextSnake(snake: Coordinate[], direction: Coordinate, food: Coordinate, size = 16) {
  const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y }
  const hitWall = head.x < 0 || head.y < 0 || head.x >= size || head.y >= size
  const hitSelf = snake.some((piece) => piece.x === head.x && piece.y === head.y)
  const ate = head.x === food.x && head.y === food.y
  return { next: ate ? [head, ...snake] : [head, ...snake.slice(0, -1)], hit: hitWall || hitSelf, ate }
}

export function canConnect(board: string[][], start: Coordinate, end: Coordinate): boolean {
  if (start.x === end.x && start.y === end.y) return false
  if (!board[start.y][start.x] || board[start.y][start.x] !== board[end.y][end.x]) return false
  const height = board.length
  const width = board[0].length
  const queue: Array<{ x: number; y: number; direction: number; turns: number }> = []
  const seen = new Set<string>()
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  for (let direction = 0; direction < 4; direction += 1) queue.push({ ...start, direction, turns: 0 })
  while (queue.length) {
    const current = queue.shift()!
    const [dx, dy] = directions[current.direction]
    const x = current.x + dx
    const y = current.y + dy
    if (x === end.x && y === end.y) return true
    if (x < 0 || y < 0 || x >= width || y >= height || board[y][x]) continue
    const key = `${x},${y},${current.direction},${current.turns}`
    if (seen.has(key)) continue
    seen.add(key)
    for (let direction = 0; direction < 4; direction += 1) {
      const turns = current.turns + (direction === current.direction ? 0 : 1)
      if (turns <= 2) queue.push({ x, y, direction, turns })
    }
  }
  return false
}

export function createLinkBoard(): string[][] {
  const icons = ['🍎', '🍐', '🍊', '🍋', '🍇', '🍓', '🍒', '🥝', '🍉', '🥕', '🌽', '🥥']
  const values = [...icons, ...icons].sort(() => Math.random() - 0.5)
  const board = Array.from({ length: 6 }, () => Array<string>(6).fill(''))
  let index = 0
  for (let y = 1; y < 5; y += 1) {
    for (let x = 1; x < 7; x += 1) board[y][x - 1] = values[index++] ?? ''
  }
  return board
}
