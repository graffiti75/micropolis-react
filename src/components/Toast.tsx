import { useEffect, useState } from 'react';
import { useHud } from '../game/context';
export function Toast() {
  const { toast } = useHud();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!toast) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 1800);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast || !visible) return null;
  return <div id="toast">{toast.text}</div>;
}
