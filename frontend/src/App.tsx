import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Card, Collapse, Input, Modal, Progress, Table, Tag, Tooltip } from 'animal-island-ui'
import { arcadeApi } from './api/client'
import { canConnect, createLinkBoard, emptyTicBoard, getTicWinner, initialSnake, isOpposite, nextSnake, type Coordinate, type TicMark } from './lib/gameLogic'

type Page = 'lobby' | 'tic-tac-toe' | 'snake' | 'link-link'
type Completion = { text: string; score: number; result: 'win' | 'loss' | 'draw' | 'finished' | 'timeout'; durationSeconds: number }

type Ranking = { rank: number; name: string; score: number }

const rankings: Record<Exclude<Page, 'lobby'>, Ranking[]> = {
  'tic-tac-toe': [{ rank: 1, name: '岛民小葵', score: 36 }, { rank: 2, name: '橘子船长', score: 29 }, { rank: 3, name: '你', score: 12 }],
  snake: [{ rank: 1, name: '西瓜狸', score: 980 }, { rank: 2, name: '小葵', score: 760 }, { rank: 3, name: '你', score: 420 }],
  'link-link': [{ rank: 1, name: '海盐熊', score: 1800 }, { rank: 2, name: '柚子', score: 1420 }, { rank: 3, name: '你', score: 1060 }],
}

const gameMeta: Array<{ code: Exclude<Page, 'lobby'>; emoji: string; title: string; description: string; color: 'app-pink' | 'app-green' | 'app-yellow' }> = [
  { code: 'tic-tac-toe', emoji: '❌', title: '井字棋', description: '与身边的朋友轮流落子，先连成一线就获胜。', color: 'app-pink' },
  { code: 'snake', emoji: '🐍', title: '贪吃蛇', description: '收集水果，避免撞墙和撞到自己的尾巴。', color: 'app-green' },
  { code: 'link-link', emoji: '🍒', title: '连连看', description: '在倒计时结束前，消除所有成对的果实。', color: 'app-yellow' },
]

export function App() {
  const [page, setPage] = useState<Page>('lobby')
  const [nickname, setNickname] = useState('小岛玩家')
  const [helpOpen, setHelpOpen] = useState(false)
  const [latestScore, setLatestScore] = useState<string>('还没有开始游戏')
  const [userId, setUserId] = useState<number | null>(null)
  const [activeSession, setActiveSession] = useState<string | null>(null)
  const [apiMessage, setApiMessage] = useState('')

  const startGame = async (target: Exclude<Page, 'lobby'>) => {
    setPage(target)
    setApiMessage('')
    try {
      const user = userId ? { id: userId, nickname } : await arcadeApi.guestUser(nickname.trim() || '匿名岛民')
      if (!userId) setUserId(user.id)
      const session = await arcadeApi.createSession(user.id, target.replace(/-/g, '_'))
      setActiveSession(session.public_id)
    } catch {
      setActiveSession(null)
      setApiMessage('后端暂不可用：当前仍可离线游玩，联网后会自动保存成绩。')
    }
  }

  const complete = useCallback((result: Completion) => {
    setLatestScore(result.text)
    const session = activeSession
    setActiveSession(null)
    if (!session) return
    void arcadeApi.finishSession(session, result.score, result.result, result.durationSeconds)
      .then(() => setApiMessage('成绩已保存到游戏历史与排行榜。'))
      .catch(() => setApiMessage('本局已完成，但成绩保存失败，请检查后端服务。'))
  }, [activeSession])

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => setPage('lobby')} aria-label="返回游戏大厅">
          <span>🏝️</span> Animal Arcade
        </button>
        <nav className="nav-actions" aria-label="主导航">
          <Button type="text" onClick={() => setPage('lobby')}>游戏大厅</Button>
          <Tooltip title="查看三款游戏的操作说明" variant="island">
            <Button type="text" onClick={() => setHelpOpen(true)}>玩法说明</Button>
          </Tooltip>
          <Input aria-label="玩家昵称" value={nickname} onChange={(event) => setNickname(event.target.value.slice(0, 16))} allowClear placeholder="输入昵称" />
        </nav>
      </header>

      {page === 'lobby' ? (
        <Lobby nickname={nickname || '匿名岛民'} latestScore={latestScore} onEnter={startGame} />
      ) : (
        <section className="game-page">
          <div className="game-page__heading">
            <Button onClick={() => setPage('lobby')}>← 返回大厅</Button>
            <Tag color="app-blue">当前玩家：{nickname || '匿名岛民'}</Tag>
          </div>
          {apiMessage && <p className="api-message">{apiMessage}</p>}
          {page === 'tic-tac-toe' && <TicTacToe onComplete={complete} />}
          {page === 'snake' && <Snake onComplete={complete} />}
          {page === 'link-link' && <LinkLink onComplete={complete} />}
          <RankingPanel game={page} />
        </section>
      )}

      <Modal open={helpOpen} title="游戏岛指南" onClose={() => setHelpOpen(false)} footer={null} typewriter={false}>
        <div className="help-content">
          <p><b>井字棋：</b>两人依次点击空格，连成横、竖或斜线即胜。</p>
          <p><b>贪吃蛇：</b>使用方向键或屏幕按钮控制移动，吃到水果会增长。</p>
          <p><b>连连看：</b>点击两个相同图案；连线最多可转两次弯才可消除。</p>
          <Button type="primary" onClick={() => setHelpOpen(false)}>知道啦</Button>
        </div>
      </Modal>
    </main>
  )
}

function Lobby({ nickname, latestScore, onEnter }: { nickname: string; latestScore: string; onEnter: (page: Exclude<Page, 'lobby'>) => Promise<void> }) {
  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">欢迎回来，{nickname}</p>
          <h1>今天要在小岛上玩什么？</h1>
          <p>三款轻量小游戏，随时开始、随时记录你的岛屿战绩。</p>
        </div>
        <Card color="app-teal" pattern="app-teal" className="status-card">
          <span className="status-card__icon">📒</span>
          <div><b>最近战绩</b><br />{latestScore}</div>
        </Card>
      </section>
      <section className="game-grid" aria-label="游戏列表">
        {gameMeta.map((game) => (
          <Card key={game.code} color={game.color} hoverable className="game-card">
            <span className="game-card__emoji">{game.emoji}</span>
            <h2>{game.title}</h2>
            <p>{game.description}</p>
            <Button type="primary" block onClick={() => void onEnter(game.code)}>开始游戏</Button>
          </Card>
        ))}
      </section>
      <section className="lobby-bottom">
        <Card type="dashed" color="app-blue">
          <h2>今日岛屿挑战</h2>
          <p>完成任意一局游戏后，成绩将保存到你的游戏历史，并进入对应排行榜。</p>
          <Collapse question="游戏成绩怎样保存？" answer="进入游戏时会创建会话；游戏结束后，前端会将成绩提交给FastAPI。MySQL负责可靠保存，Redis负责加速排行榜读取。" />
        </Card>
      </section>
    </>
  )
}

function TicTacToe({ onComplete }: { onComplete: (result: Completion) => void }) {
  const [board, setBoard] = useState<TicMark[]>(emptyTicBoard)
  const [turn, setTurn] = useState<TicMark>('X')
  const winner = getTicWinner(board)
  const reset = () => { setBoard(emptyTicBoard()); setTurn('X') }
  const place = (index: number) => {
    if (winner || board[index]) return
    const next = [...board]
    next[index] = turn
    setBoard(next)
    const result = getTicWinner(next)
    if (result) onComplete(result === 'draw'
      ? { text: '井字棋：平局，获得 1 积分', score: 1, result: 'draw', durationSeconds: 0 }
      : { text: `井字棋：${result} 获胜，获得 3 积分`, score: 3, result: 'win', durationSeconds: 0 })
    else setTurn(turn === 'X' ? 'O' : 'X')
  }
  return (
    <Card color="app-pink" className="game-card-shell">
      <div className="game-header"><div><h1>❌ 井字棋</h1><p>{winner ? (winner === 'draw' ? '本局平局！' : `${winner} 获胜！`) : `轮到 ${turn} 落子`}</p></div><Button onClick={reset}>重新开始</Button></div>
      <div className="tic-board" role="grid" aria-label="井字棋棋盘">
        {board.map((cell, index) => <button type="button" className="tic-cell" key={index} onClick={() => place(index)} aria-label={`第 ${index + 1} 格`}>{cell}</button>)}
      </div>
    </Card>
  )
}

function Snake({ onComplete }: { onComplete: (result: Completion) => void }) {
  const [snake, setSnake] = useState<Coordinate[]>(initialSnake)
  const [direction, setDirection] = useState<Coordinate>({ x: 1, y: 0 })
  const [food, setFood] = useState<Coordinate>({ x: 11, y: 8 })
  const [running, setRunning] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [score, setScore] = useState(0)
  const selectDirection = useCallback((next: Coordinate) => setDirection((current) => isOpposite(current, next) ? current : next), [])
  const restart = () => { setSnake(initialSnake()); setDirection({ x: 1, y: 0 }); setFood({ x: 11, y: 8 }); setScore(0); setGameOver(false); setRunning(true) }

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const directions: Record<string, Coordinate> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } }
      if (directions[event.key]) { event.preventDefault(); selectDirection(directions[event.key]) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [selectDirection])

  useEffect(() => {
    if (!running || gameOver) return
    const timer = window.setInterval(() => {
      setSnake((current) => {
        const result = nextSnake(current, direction, food)
        if (result.hit) { setRunning(false); setGameOver(true); onComplete({ text: `贪吃蛇：本局 ${score} 分`, score, result: 'finished', durationSeconds: 0 }); return current }
        if (result.ate) {
          setScore((value) => value + 10)
          let candidate: Coordinate
          do candidate = { x: Math.floor(Math.random() * 16), y: Math.floor(Math.random() * 16) }
          while (result.next.some((item) => item.x === candidate.x && item.y === candidate.y))
          setFood(candidate)
        }
        return result.next
      })
    }, 190)
    return () => window.clearInterval(timer)
  }, [direction, food, gameOver, onComplete, running, score])

  const cells = useMemo(() => Array.from({ length: 256 }, (_, index) => ({ x: index % 16, y: Math.floor(index / 16) })), [])
  const occupied = (cell: Coordinate) => snake.findIndex((piece) => piece.x === cell.x && piece.y === cell.y)
  return (
    <Card color="app-green" className="game-card-shell">
      <div className="game-header"><div><h1>🐍 贪吃蛇</h1><p>{gameOver ? '撞到了！点击重新开始再挑战一次。' : running ? '使用方向键或下方控制按钮。' : '点击开始，让小蛇出发。'}</p></div><Tag color="app-orange">分数：{score}</Tag></div>
      <div className="snake-board" aria-label="贪吃蛇棋盘">
        {cells.map((cell) => { const part = occupied(cell); return <span className={part === 0 ? 'snake-cell snake-head' : part > 0 ? 'snake-cell snake-body' : cell.x === food.x && cell.y === food.y ? 'snake-cell snake-food' : 'snake-cell'} key={`${cell.x}-${cell.y}`} /> })}
      </div>
      <div className="snake-controls">
        <Button onClick={() => selectDirection({ x: 0, y: -1 })}>↑</Button>
        <Button onClick={() => selectDirection({ x: -1, y: 0 })}>←</Button>
        <Button type="primary" onClick={() => setRunning((value) => !value)}>{running ? '暂停' : '开始'}</Button>
        <Button onClick={() => selectDirection({ x: 1, y: 0 })}>→</Button>
        <Button onClick={() => selectDirection({ x: 0, y: 1 })}>↓</Button>
        <Button onClick={restart}>重新开始</Button>
      </div>
    </Card>
  )
}

function LinkLink({ onComplete }: { onComplete: (result: Completion) => void }) {
  const [board, setBoard] = useState(createLinkBoard)
  const [selected, setSelected] = useState<Coordinate | null>(null)
  const [seconds, setSeconds] = useState(90)
  const [score, setScore] = useState(0)
  const [message, setMessage] = useState('找出两枚可以连起来的相同果实。')
  const restart = () => { setBoard(createLinkBoard()); setSelected(null); setSeconds(90); setScore(0); setMessage('新一轮开始，祝你好运！') }
  const cleared = board.flat().every((item) => !item)
  useEffect(() => {
    if (seconds <= 0 || cleared) return
    const timer = window.setInterval(() => setSeconds((value) => value - 1), 1000)
    return () => window.clearInterval(timer)
  }, [cleared, seconds])
  useEffect(() => {
    if (seconds === 0) onComplete({ text: `连连看：时间到，本局 ${score} 分`, score, result: 'timeout', durationSeconds: 90 })
  }, [onComplete, score, seconds])
  useEffect(() => {
    if (cleared && score > 0) onComplete({ text: `连连看：全部消除！获得 ${score} 分`, score, result: 'finished', durationSeconds: 90 - seconds })
  }, [cleared, onComplete, score])
  const choose = (cell: Coordinate) => {
    if (!board[cell.y][cell.x] || seconds <= 0 || cleared) return
    if (!selected) { setSelected(cell); return }
    if (selected.x === cell.x && selected.y === cell.y) { setSelected(null); return }
    if (canConnect(board, selected, cell)) {
      const next = board.map((row) => [...row]); next[selected.y][selected.x] = ''; next[cell.y][cell.x] = ''
      setBoard(next); setScore((value) => value + 100); setMessage('配对成功！'); setSelected(null)
    } else { setSelected(cell); setMessage('这对果实暂时不能连通，再试试。') }
  }
  const percent = Math.max(0, Math.round((seconds / 90) * 100))
  return (
    <Card color="app-yellow" className="game-card-shell">
      <div className="game-header"><div><h1>🍒 连连看</h1><p>{seconds === 0 ? '时间到了！' : cleared ? '太棒了，全部消除！' : message}</p></div><Tag color="app-red">得分：{score}</Tag></div>
      <div className="timer-line"><span>剩余 {seconds} 秒</span><Progress percent={percent} /></div>
      <div className="link-board" aria-label="连连看棋盘">
        {board.map((row, y) => row.map((item, x) => <button type="button" key={`${x}-${y}`} onClick={() => choose({ x, y })} className={`link-cell ${selected?.x === x && selected.y === y ? 'is-selected' : ''}`} disabled={!item}>{item}</button>))}
      </div>
      <div className="game-actions"><Button type="primary" onClick={restart}>重新洗牌</Button><Button onClick={() => setMessage('提示：优先寻找相邻或同一行/列的相同果实。')}>查看提示</Button></div>
    </Card>
  )
}

function RankingPanel({ game }: { game: Exclude<Page, 'lobby'> }) {
  const [entries, setEntries] = useState<Ranking[]>(rankings[game])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void arcadeApi.leaderboard(game.replace(/-/g, '_'))
      .then(({ entries: data }) => {
        if (!cancelled && data.length > 0) setEntries(data.map((item) => ({ rank: item.rank, name: item.nickname, score: item.score })))
      })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [game])
  return (
    <Card type="dashed" color="app-blue" className="ranking-panel">
      <h2>🏆 {gameMeta.find((item) => item.code === game)?.title}排行榜</h2>
      <Table
        loading={loading}
        columns={[{ title: '排名', dataIndex: 'rank' }, { title: '岛民', dataIndex: 'name' }, { title: '得分', dataIndex: 'score', align: 'right' }]}
        dataSource={entries as unknown as Record<string, unknown>[]}
        rowKey="rank"
      />
      <p className="muted">排行榜优先读取FastAPI接口；离线时显示演示数据。</p>
    </Card>
  )
}
