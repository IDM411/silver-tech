import { createRoot } from 'react-dom/client';
import '@fontsource/niconne/latin-400.css';
import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/im-fell-english/latin-400-italic.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-400-italic.css';
import '@fontsource/alegreya/latin-700.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@xyflow/react/dist/style.css';
import './ui/style.css';
import { App } from './ui/App';

createRoot(document.getElementById('root')!).render(<App />);
