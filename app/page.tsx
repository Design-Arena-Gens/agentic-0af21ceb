'use client'

import { useEffect, useRef, useState } from 'react'

interface Position {
  x: number
  y: number
}

interface Enemy {
  x: number
  y: number
  direction: number
  speed: number
  chaseMode: boolean
}

export default function VentHorrorGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameOver' | 'win'>('menu')
  const [score, setScore] = useState(0)

  const gameRef = useRef({
    player: { x: 100, y: 100 },
    enemies: [] as Enemy[],
    collectibles: [] as Position[],
    keys: { w: false, a: false, s: false, d: false },
    ventMap: [] as number[][],
    flashlightOn: false,
    battery: 100,
    collected: 0,
    lastTime: 0,
    breathTimer: 0,
    cameraOffset: { x: 0, y: 0 },
  })

  useEffect(() => {
    if (gameState !== 'playing') return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    const game = gameRef.current

    // Initialize vent map (0 = wall, 1 = path)
    const mapWidth = 60
    const mapHeight = 40
    const cellSize = 30

    // Create maze-like vent system
    const ventMap: number[][] = []
    for (let y = 0; y < mapHeight; y++) {
      ventMap[y] = []
      for (let x = 0; x < mapWidth; x++) {
        // Create corridors
        if ((y % 4 === 1 || y % 4 === 2) && x % 2 === 0) {
          ventMap[y][x] = 1
        } else if ((x % 4 === 1 || x % 4 === 2) && y % 2 === 0) {
          ventMap[y][x] = 1
        } else {
          ventMap[y][x] = 0
        }
      }
    }

    game.ventMap = ventMap

    // Spawn enemies in the vents
    game.enemies = []
    for (let i = 0; i < 5; i++) {
      let ex, ey
      do {
        ex = Math.floor(Math.random() * mapWidth) * cellSize
        ey = Math.floor(Math.random() * mapHeight) * cellSize
      } while (ventMap[Math.floor(ey / cellSize)]?.[Math.floor(ex / cellSize)] !== 1 ||
               Math.hypot(ex - game.player.x, ey - game.player.y) < 300)

      game.enemies.push({
        x: ex,
        y: ey,
        direction: Math.random() * Math.PI * 2,
        speed: 0.8,
        chaseMode: false,
      })
    }

    // Spawn collectibles
    game.collectibles = []
    for (let i = 0; i < 10; i++) {
      let cx, cy
      do {
        cx = Math.floor(Math.random() * mapWidth) * cellSize + 15
        cy = Math.floor(Math.random() * mapHeight) * cellSize + 15
      } while (ventMap[Math.floor(cy / cellSize)]?.[Math.floor(cx / cellSize)] !== 1)

      game.collectibles.push({ x: cx, y: cy })
    }

    // Keyboard controls
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (key === 'w' || key === 'a' || key === 's' || key === 'd') {
        game.keys[key] = true
      }
      if (key === ' ' || key === 'f') {
        game.flashlightOn = !game.flashlightOn
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (key === 'w' || key === 'a' || key === 's' || key === 'd') {
        game.keys[key] = false
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    // Game loop
    let animationId: number
    const gameLoop = (timestamp: number) => {
      const deltaTime = timestamp - game.lastTime
      game.lastTime = timestamp

      // Clear canvas
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // Camera follows player
      game.cameraOffset.x = canvas.width / 2 - game.player.x
      game.cameraOffset.y = canvas.height / 2 - game.player.y

      ctx.save()
      ctx.translate(game.cameraOffset.x, game.cameraOffset.y)

      // Draw vent system
      for (let y = 0; y < mapHeight; y++) {
        for (let x = 0; x < mapWidth; x++) {
          if (ventMap[y][x] === 1) {
            ctx.fillStyle = '#1a1a1a'
            ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize)
            ctx.strokeStyle = '#333333'
            ctx.strokeRect(x * cellSize, y * cellSize, cellSize, cellSize)
          } else {
            ctx.fillStyle = '#0a0a0a'
            ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize)
          }
        }
      }

      // Player movement
      const moveSpeed = 2.5
      let newX = game.player.x
      let newY = game.player.y

      if (game.keys.w) newY -= moveSpeed
      if (game.keys.s) newY += moveSpeed
      if (game.keys.a) newX -= moveSpeed
      if (game.keys.d) newX += moveSpeed

      // Collision detection
      const playerCellX = Math.floor(newX / cellSize)
      const playerCellY = Math.floor(newY / cellSize)

      if (ventMap[playerCellY]?.[playerCellX] === 1) {
        game.player.x = newX
        game.player.y = newY
      }

      // Draw collectibles
      game.collectibles = game.collectibles.filter(collectible => {
        const distance = Math.hypot(collectible.x - game.player.x, collectible.y - game.player.y)

        if (distance < 20) {
          game.collected++
          setScore(game.collected)
          return false
        }

        ctx.fillStyle = '#FFD700'
        ctx.beginPath()
        ctx.arc(collectible.x, collectible.y, 8, 0, Math.PI * 2)
        ctx.fill()

        // Glow effect
        const gradient = ctx.createRadialGradient(collectible.x, collectible.y, 0, collectible.x, collectible.y, 20)
        gradient.addColorStop(0, 'rgba(255, 215, 0, 0.4)')
        gradient.addColorStop(1, 'rgba(255, 215, 0, 0)')
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(collectible.x, collectible.y, 20, 0, Math.PI * 2)
        ctx.fill()

        return true
      })

      // Update and draw enemies
      for (const enemy of game.enemies) {
        const distanceToPlayer = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y)

        // Chase player if close and flashlight is on
        if (distanceToPlayer < 250 && game.flashlightOn) {
          enemy.chaseMode = true
        } else if (distanceToPlayer > 400) {
          enemy.chaseMode = false
        }

        if (enemy.chaseMode) {
          const angle = Math.atan2(game.player.y - enemy.y, game.player.x - enemy.x)
          enemy.x += Math.cos(angle) * enemy.speed * 1.5
          enemy.y += Math.sin(angle) * enemy.speed * 1.5
        } else {
          // Random movement
          enemy.x += Math.cos(enemy.direction) * enemy.speed
          enemy.y += Math.sin(enemy.direction) * enemy.speed

          if (Math.random() < 0.02) {
            enemy.direction = Math.random() * Math.PI * 2
          }
        }

        // Keep enemies in vents
        const enemyCellX = Math.floor(enemy.x / cellSize)
        const enemyCellY = Math.floor(enemy.y / cellSize)

        if (ventMap[enemyCellY]?.[enemyCellX] !== 1) {
          enemy.direction += Math.PI
          enemy.x += Math.cos(enemy.direction) * 5
          enemy.y += Math.sin(enemy.direction) * 5
        }

        // Draw enemy
        if (distanceToPlayer < 300 || game.flashlightOn) {
          ctx.fillStyle = enemy.chaseMode ? '#FF0000' : '#8B0000'
          ctx.beginPath()
          ctx.arc(enemy.x, enemy.y, 12, 0, Math.PI * 2)
          ctx.fill()

          // Eyes
          ctx.fillStyle = enemy.chaseMode ? '#FFFF00' : '#FF4444'
          ctx.beginPath()
          ctx.arc(enemy.x - 4, enemy.y - 3, 3, 0, Math.PI * 2)
          ctx.arc(enemy.x + 4, enemy.y - 3, 3, 0, Math.PI * 2)
          ctx.fill()

          if (enemy.chaseMode) {
            const gradient = ctx.createRadialGradient(enemy.x, enemy.y, 0, enemy.x, enemy.y, 40)
            gradient.addColorStop(0, 'rgba(255, 0, 0, 0.3)')
            gradient.addColorStop(1, 'rgba(255, 0, 0, 0)')
            ctx.fillStyle = gradient
            ctx.beginPath()
            ctx.arc(enemy.x, enemy.y, 40, 0, Math.PI * 2)
            ctx.fill()
          }
        }

        // Check collision with player
        if (distanceToPlayer < 25) {
          setGameState('gameOver')
        }
      }

      // Flashlight effect
      if (game.flashlightOn && game.battery > 0) {
        game.battery -= 0.05

        const gradient = ctx.createRadialGradient(game.player.x, game.player.y, 20, game.player.x, game.player.y, 200)
        gradient.addColorStop(0, 'rgba(255, 255, 200, 0.3)')
        gradient.addColorStop(0.5, 'rgba(255, 255, 200, 0.1)')
        gradient.addColorStop(1, 'rgba(255, 255, 200, 0)')
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(game.player.x, game.player.y, 200, 0, Math.PI * 2)
        ctx.fill()
      } else if (game.battery <= 0) {
        game.flashlightOn = false
      }

      // Battery recharge when off
      if (!game.flashlightOn && game.battery < 100) {
        game.battery += 0.02
      }

      // Draw player
      ctx.fillStyle = '#4CAF50'
      ctx.beginPath()
      ctx.arc(game.player.x, game.player.y, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#2E7D32'
      ctx.lineWidth = 2
      ctx.stroke()

      // Ambient darkness around player
      const vignette = ctx.createRadialGradient(game.player.x, game.player.y, 100, game.player.x, game.player.y, 300)
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)')
      vignette.addColorStop(1, 'rgba(0, 0, 0, 0.8)')
      ctx.fillStyle = vignette
      ctx.fillRect(game.player.x - 400, game.player.y - 400, 800, 800)

      ctx.restore()

      // UI
      ctx.fillStyle = '#ffffff'
      ctx.font = '24px monospace'
      ctx.fillText(`Items: ${game.collected}/10`, 20, 40)

      // Battery bar
      ctx.fillStyle = '#333333'
      ctx.fillRect(20, 60, 200, 20)
      ctx.fillStyle = game.battery > 30 ? '#4CAF50' : '#FF5722'
      ctx.fillRect(20, 60, (game.battery / 100) * 200, 20)
      ctx.strokeStyle = '#ffffff'
      ctx.strokeRect(20, 60, 200, 20)
      ctx.fillText('Battery', 20, 55)

      ctx.fillText(`Flashlight: ${game.flashlightOn ? 'ON' : 'OFF'} (F)`, 20, 110)

      // Breathing effect
      game.breathTimer += deltaTime
      if (game.breathTimer > 3000) {
        ctx.fillStyle = `rgba(0, 0, 0, ${0.2 + Math.sin(timestamp / 1000) * 0.1})`
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }

      // Win condition
      if (game.collected >= 10) {
        setGameState('win')
      }

      if (gameState === 'playing') {
        animationId = requestAnimationFrame(gameLoop)
      }
    }

    animationId = requestAnimationFrame(gameLoop)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      cancelAnimationFrame(animationId)
    }
  }, [gameState])

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000', position: 'relative' }}>
      {gameState === 'menu' && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          color: '#ffffff',
          fontFamily: 'monospace',
          zIndex: 10
        }}>
          <h1 style={{ fontSize: '48px', marginBottom: '20px', color: '#FF0000' }}>VENT HORROR</h1>
          <p style={{ fontSize: '20px', marginBottom: '30px' }}>Collect 10 items while avoiding the creatures in the vents</p>
          <p style={{ fontSize: '16px', marginBottom: '10px' }}>WASD - Move</p>
          <p style={{ fontSize: '16px', marginBottom: '30px' }}>F/Space - Toggle Flashlight</p>
          <button
            onClick={() => setGameState('playing')}
            style={{
              padding: '15px 40px',
              fontSize: '24px',
              background: '#8B0000',
              color: '#ffffff',
              border: '2px solid #FF0000',
              cursor: 'pointer',
              fontFamily: 'monospace'
            }}
          >
            START GAME
          </button>
        </div>
      )}

      {gameState === 'gameOver' && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          color: '#ffffff',
          fontFamily: 'monospace',
          zIndex: 10
        }}>
          <h1 style={{ fontSize: '48px', marginBottom: '20px', color: '#FF0000' }}>GAME OVER</h1>
          <p style={{ fontSize: '24px', marginBottom: '30px' }}>You were caught!</p>
          <p style={{ fontSize: '20px', marginBottom: '30px' }}>Items collected: {score}/10</p>
          <button
            onClick={() => {
              setScore(0)
              gameRef.current.collected = 0
              setGameState('playing')
            }}
            style={{
              padding: '15px 40px',
              fontSize: '24px',
              background: '#8B0000',
              color: '#ffffff',
              border: '2px solid #FF0000',
              cursor: 'pointer',
              fontFamily: 'monospace'
            }}
          >
            TRY AGAIN
          </button>
        </div>
      )}

      {gameState === 'win' && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          color: '#ffffff',
          fontFamily: 'monospace',
          zIndex: 10
        }}>
          <h1 style={{ fontSize: '48px', marginBottom: '20px', color: '#4CAF50' }}>YOU ESCAPED!</h1>
          <p style={{ fontSize: '24px', marginBottom: '30px' }}>All items collected!</p>
          <button
            onClick={() => {
              setScore(0)
              gameRef.current.collected = 0
              setGameState('playing')
            }}
            style={{
              padding: '15px 40px',
              fontSize: '24px',
              background: '#2E7D32',
              color: '#ffffff',
              border: '2px solid #4CAF50',
              cursor: 'pointer',
              fontFamily: 'monospace'
            }}
          >
            PLAY AGAIN
          </button>
        </div>
      )}

      <canvas ref={canvasRef} style={{ display: 'block' }} />
    </div>
  )
}
