import { render } from 'preact';
import '../../pages/styles.css';
import { OptionsApp } from '../../pages/options/App';

render(<OptionsApp />, document.getElementById('app')!);
