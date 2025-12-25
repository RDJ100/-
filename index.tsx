import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";
import { 
  Trophy, 
  Play, 
  RotateCcw, 
  Pause, 
  ChevronUp, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight,
  MessageSquareQuote
} from 'lucide-react';

// --- Constants ---
const GRID_SIZE = 20;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 },
];
const INITIAL_DIRECTION = 'UP';
const SPEED_BASE = 150;
const SPEED_MIN = 60;

type Point = { x: number; y: number };
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type GameStatus = 'START' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

// --- Custom Hooks ---
function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback);
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);
  useEffect(() => {
    if (delay !== null) {
      const id = setInterval(() => savedCallback.current(), delay);
      return () => clearInterval(id);
    }
  }, [delay]);
}

// --- App Component ---
const App: React.FC = () => {
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [direction, setDirection] = useState<Direction>(INITIAL_DIRECTION);
  const [status, setStatus] = useState<GameStatus>('START');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [aiCommentary, setAiCommentary] = useState<string>('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  const directionRef = useRef<Direction>(INITIAL_DIRECTION);

  // Load High Score
  useEffect(() => {
    const saved = localStorage.getItem('snake-high-score');
    if (saved) setHighScore(parseInt(saved, 10));
  }, []);

  // Update High Score
  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('snake-high-score', score.toString());
    }
  }, [score, highScore]);

  const generateFood = useCallback((currentSnake: Point[]) => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      // Ensure food doesn't land on snake body
      const onSnake = currentSnake.some(seg => seg.x === newFood.x && seg.y === newFood.y);
      if (!onSnake) break;
    }
    return newFood;
  }, []);

  const fetchAiCommentary = async (finalScore: number) => {
    setIsAiLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `I just finished playing Snake and got a score of ${finalScore}. Tell me something about my performance.`,
        config: {
          systemInstruction: 'You are a witty, slightly competitive gaming coach. Keep it under 20 words. Use humor.',
          temperature: 0.8,
        },
      });
      setAiCommentary(response.text || "Nice try, keep slithering!");
    } catch (error) {
      console.error("AI Error:", error);
      setAiCommentary("The AI is speechless at your... talent.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const gameOver = () => {
    setStatus('GAME_OVER');
    fetchAiCommentary(score);
  };

  const moveSnake = useCallback(() => {
    setSnake(prevSnake => {
      const head = prevSnake[0];
      const newHead = { ...head };

      switch (directionRef.current) {
        case 'UP': newHead.y -= 1; break;
        case 'DOWN': newHead.y += 1; break;
        case 'LEFT': newHead.x -= 1; break;
        case 'RIGHT': newHead.x += 1; break;
      }

      // Wall collision
      if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
        gameOver();
        return prevSnake;
      }

      // Self collision
      if (prevSnake.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
        gameOver();
        return prevSnake;
      }

      const newSnake = [newHead, ...prevSnake];

      // Food check
      if (newHead.x === food.x && newHead.y === food.y) {
        setScore(s => s + 10);
        setFood(generateFood(newSnake));
      } else {
        newSnake.pop();
      }

      return newSnake;
    });
  }, [food, generateFood]);

  useInterval(
    status === 'PLAYING' ? moveSnake : null,
    Math.max(SPEED_MIN, SPEED_BASE - Math.floor(score / 50) * 5)
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (status !== 'PLAYING') return;
      switch (e.key) {
        case 'ArrowUp': if (direction !== 'DOWN') changeDirection('UP'); break;
        case 'ArrowDown': if (direction !== 'UP') changeDirection('DOWN'); break;
        case 'ArrowLeft': if (direction !== 'RIGHT') changeDirection('LEFT'); break;
        case 'ArrowRight': if (direction !== 'LEFT') changeDirection('RIGHT'); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, direction]);

  const changeDirection = (newDir: Direction) => {
    // Prevent 180 degree turns in a single step
    if (
      (newDir === 'UP' && directionRef.current !== 'DOWN') ||
      (newDir === 'DOWN' && directionRef.current !== 'UP') ||
      (newDir === 'LEFT' && directionRef.current !== 'RIGHT') ||
      (newDir === 'RIGHT' && directionRef.current !== 'LEFT')
    ) {
      setDirection(newDir);
      directionRef.current = newDir;
    }
  };

  const startGame = () => {
    setSnake(INITIAL_SNAKE);
    setDirection(INITIAL_DIRECTION);
    directionRef.current = INITIAL_DIRECTION;
    setScore(0);
    setAiCommentary('');
    setStatus('PLAYING');
    setFood(generateFood(INITIAL_SNAKE));
  };

  const togglePause = () => {
    if (status === 'PLAYING') setStatus('PAUSED');
    else if (status === 'PAUSED') setStatus('PLAYING');
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4">
      {/* Header */}
      <div className="w-full max-w-[400px] flex justify-between items-end mb-6">
        <div>
          <h1 className="text-3xl font-orbitron font-bold text-green-500 tracking-tighter">NEON SNAKE</h1>
          <p className="text-xs text-slate-400 font-semibold uppercase tracking-widest">AI Enhanced Edition</p>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-1 text-slate-400 text-xs font-bold uppercase">
            <Trophy size={14} className="text-yellow-500" /> High Score
          </div>
          <div className="text-xl font-orbitron text-white">{highScore}</div>
        </div>
      </div>

      {/* Game Area Container */}
      <div className="relative group">
        {/* Game Board */}
        <div 
          className="bg-slate-900 border-4 border-slate-800 rounded-xl overflow-hidden relative shadow-2xl"
          style={{ 
            width: 'min(90vw, 400px)', 
            height: 'min(90vw, 400px)',
            display: 'grid',
            gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
            gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
          }}
        >
          {/* Grid helper (optional, for aesthetics) */}
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{
            backgroundImage: 'linear-gradient(#475569 1px, transparent 1px), linear-gradient(90deg, #475569 1px, transparent 1px)',
            backgroundSize: `${100 / GRID_SIZE}% ${100 / GRID_SIZE}%`
          }}></div>

          {/* Snake */}
          {snake.map((p, i) => (
            <div 
              key={`${i}-${p.x}-${p.y}`}
              className={`rounded-sm transition-all duration-150 ${i === 0 ? 'bg-green-400 z-10' : 'bg-green-600 opacity-80'}`}
              style={{
                gridColumnStart: p.x + 1,
                gridRowStart: p.y + 1,
                boxShadow: i === 0 ? '0 0 10px #4ade80' : 'none'
              }}
            />
          ))}

          {/* Food */}
          <div 
            className="bg-pink-500 rounded-full animate-pulse food-shadow"
            style={{
              gridColumnStart: food.x + 1,
              gridRowStart: food.y + 1,
            }}
          />

          {/* Overlays */}
          {status === 'START' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/80 backdrop-blur-sm">
              <button 
                onClick={startGame}
                className="group flex flex-col items-center gap-4 transition-transform hover:scale-110"
              >
                <div className="p-6 bg-green-500 rounded-full shadow-lg shadow-green-500/40 text-slate-900">
                  <Play size={48} fill="currentColor" />
                </div>
                <span className="font-orbitron text-xl font-bold text-white uppercase tracking-widest">Start Game</span>
              </button>
            </div>
          )}

          {status === 'PAUSED' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/60 backdrop-blur-sm">
              <button 
                onClick={togglePause}
                className="p-6 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all"
              >
                <Play size={48} fill="currentColor" />
              </button>
              <span className="mt-4 font-orbitron text-xl font-bold">PAUSED</span>
            </div>
          )}

          {status === 'GAME_OVER' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md p-6 text-center animate-in fade-in zoom-in duration-300">
              <h2 className="text-4xl font-orbitron font-bold text-red-500 mb-2">GAME OVER</h2>
              <div className="text-6xl font-orbitron font-bold mb-6">{score}</div>
              
              <div className="mb-8 min-h-[60px] flex flex-col items-center">
                {isAiLoading ? (
                  <div className="flex gap-2 items-center text-slate-400 animate-pulse">
                    <MessageSquareQuote size={20} />
                    <span>Coach is thinking...</span>
                  </div>
                ) : aiCommentary && (
                  <div className="bg-slate-800/50 p-4 rounded-lg relative italic text-slate-200 text-sm border-l-4 border-green-500 max-w-[80%]">
                    "{aiCommentary}"
                  </div>
                )}
              </div>

              <button 
                onClick={startGame}
                className="flex items-center gap-2 px-8 py-3 bg-green-500 hover:bg-green-400 text-slate-950 font-bold rounded-full shadow-xl shadow-green-500/20 transition-all active:scale-95"
              >
                <RotateCcw size={20} /> RESTART
              </button>
            </div>
          )}
        </div>

        {/* Floating Score Display */}
        <div className="absolute -top-4 -right-4 bg-green-500 text-slate-950 px-3 py-1 rounded-full font-orbitron font-bold shadow-lg z-10">
          {score}
        </div>
      </div>

      {/* Control Pad (Visible on mobile/small screens) */}
      <div className="mt-8 grid grid-cols-3 gap-2 sm:hidden">
        <div />
        <button 
          className="w-16 h-16 flex items-center justify-center bg-slate-800 rounded-xl active:bg-slate-700"
          onPointerDown={() => changeDirection('UP')}
        >
          <ChevronUp size={32} />
        </button>
        <div />
        <button 
          className="w-16 h-16 flex items-center justify-center bg-slate-800 rounded-xl active:bg-slate-700"
          onPointerDown={() => changeDirection('LEFT')}
        >
          <ChevronLeft size={32} />
        </button>
        <button 
          className="w-16 h-16 flex items-center justify-center bg-slate-800 rounded-xl active:bg-slate-700"
          onPointerDown={togglePause}
        >
          {status === 'PAUSED' ? <Play size={24} fill="currentColor" /> : <Pause size={24} fill="currentColor" />}
        </button>
        <button 
          className="w-16 h-16 flex items-center justify-center bg-slate-800 rounded-xl active:bg-slate-700"
          onPointerDown={() => changeDirection('RIGHT')}
        >
          <ChevronRight size={32} />
        </button>
        <div />
        <button 
          className="w-16 h-16 flex items-center justify-center bg-slate-800 rounded-xl active:bg-slate-700"
          onPointerDown={() => changeDirection('DOWN')}
        >
          <ChevronDown size={32} />
        </button>
        <div />
      </div>

      {/* Desktop Controls Info */}
      <div className="mt-8 text-slate-500 text-sm hidden sm:block">
        Use <span className="text-slate-300 font-bold">Arrow Keys</span> to move • <span className="text-slate-300 font-bold">Space</span> to pause
      </div>
    </div>
  );
};

// Handle Space for pause
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    const pauseBtn = document.querySelector('[onPointerDown="togglePause"]') as HTMLButtonElement;
    if (pauseBtn) pauseBtn.click();
  }
});

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<App />);
