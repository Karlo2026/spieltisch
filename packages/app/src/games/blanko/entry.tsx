import type { GameProps } from '../../game-props.ts';
import { BlankoApp } from './BlankoApp.tsx';
import './styles.css';

/** Der Einstieg, den die Spieleauswahl lädt: Spiel und Stylesheet kommen zusammen. */
export default function Blanko(props: GameProps) {
  return (
    <div className="game-root blanko">
      <BlankoApp {...props} />
    </div>
  );
}
