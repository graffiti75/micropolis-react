import { useState, useRef } from 'react';
import { BudgetWindow } from './components/BudgetWindow';
import { OrdinancesWindow } from './components/OrdinancesWindow';
import { NeighborsWindow } from './components/NeighborsWindow';
import { GameCanvas, type GameCanvasHandle } from './components/GameCanvas';
import { InspectPanel } from './components/InspectPanel';
import { SystemMenu } from './components/SystemMenu';
import { Ticker } from './components/Ticker';
import { Toast } from './components/Toast';
import { Toolbar } from './components/Toolbar';
import { LayerBar } from './components/LayerBar';
import { TopBar } from './components/TopBar';
import { useHud } from './game/context';
type ModalId = 'budget' | 'laws' | 'deals' | 'menu' | null;
export function App() {
  const canvasRef = useRef<GameCanvasHandle>(null);
  const { tool } = useHud();
  const [modal, setModal] = useState<ModalId>(null);
  return (
    <>
      <TopBar onZoom={(f) => canvasRef.current?.zoom(f)} onOpenBudget={() => setModal('budget')} onOpenLaws={() => setModal('laws')} onOpenDeals={() => setModal('deals')} onOpenMenu={() => setModal('menu')} />
      <div id="main">
        <Toolbar onFocusTile={(gx, gy) => canvasRef.current?.focus(gx, gy)} />
        <div id="viewport" data-tool={tool}>
          <GameCanvas ref={canvasRef} />
          <LayerBar />
          <InspectPanel />
          <Toast />
        </div>
      </div>
      <Ticker />
      {modal === 'budget' && <BudgetWindow onClose={() => setModal(null)} />}
      {modal === 'laws' && <OrdinancesWindow onClose={() => setModal(null)} />}
      {modal === 'deals' && <NeighborsWindow onClose={() => setModal(null)} />}
      {modal === 'menu' && <SystemMenu onClose={() => setModal(null)} />}
    </>
  );
}
