import { useRoute } from './core/router';
import { TestRunner } from './screens/TestRunner';
import { Home, Results } from './screens/placeholders';

export default function App() {
  const [page, arg] = useRoute();
  let view;
  switch (page) {
    case 'test':
      view = <TestRunner testId={arg} />;
      break;
    case 'results':
      view = <Results />;
      break;
    default:
      view = <Home />;
  }
  return <main className="sk-main">{view}</main>;
}
