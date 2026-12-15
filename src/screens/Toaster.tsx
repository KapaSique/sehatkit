import { Text } from '@astryxdesign/core/Text';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { STROKE } from '../ui/icons';
import { useToast } from './toast';
import './shell.css';

/** Short messages in a polite live region. */
export function Toaster() {
  const { text, failed } = useToast();
  const Glyph = failed ? TriangleAlert : CircleCheck;
  return (
    <div className="sk-toast-wrap" role="status" aria-live="polite">
      {text && (
        <Text type="label" className="sk-toast">
          <Glyph size={18} strokeWidth={STROKE} aria-hidden="true" />
          {text}
        </Text>
      )}
    </div>
  );
}
