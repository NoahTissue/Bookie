import { render } from 'preact';
import '../../pages/styles.css';
import { PlannerApp } from '../../pages/planner/App';

render(<PlannerApp />, document.getElementById('app')!);
