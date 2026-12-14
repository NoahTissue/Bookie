import { render } from 'preact';
import '../../pages/styles.css';
import './welcome.css';
import { Welcome } from './Welcome';

render(<Welcome />, document.getElementById('app')!);
