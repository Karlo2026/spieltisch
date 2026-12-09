import type { GameProps } from '../../game-props.ts';
import { KniffelApp } from './KniffelApp.tsx';
import './styles.css';

/** Der Einstieg, den die Spieleauswahl lädt: Spiel und Stylesheet kommen zusammen. */
export default function Kniffel(props: GameProps) {
  return (
    <div className="game-root kniffel">
      <KniffelApp {...props} />
    </div>
  );
}
