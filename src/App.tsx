import { useRef } from 'react';
import { GameCanvas, type GameCanvasHandle } from './components/GameCanvas';
import { InspectPanel } from './components/InspectPanel';
import { Ticker } from './components/Ticker';
import { Toast } from './components/Toast';
import { Toolbar } from './components/Toolbar';
import { TopBar } from './components/TopBar';
import { useHud } from './game/context';
export function App() {
  const canvasRef = useRef<GameCanvasHandle>(null);
  const { tool } = useHud();
  return (
    <>
      <TopBar onZoom={(f) => canvasRef.current?.zoom(f)} />
      <div id="main">
        <Toolbar onFocusTile={(gx, gy) => canvasRef.current?.focus(gx, gy)} />
        <div id="viewport" data-tool={tool}>
          <GameCanvas ref={canvasRef} />
          <InspectPanel />
          <Toast />
        </div>
      </div>
      <Ticker />
    </>
  );
}
