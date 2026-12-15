import { useId, type ReactNode } from 'react';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Button as AxButton } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { Trash2, X } from 'lucide-react';
import { useT } from '../i18n';
import { STROKE } from '../ui/icons';
import { textOf } from '../ui/text';
import './shell.css';

/**
 * Modal sheets (Astryx BottomSheet: native modal <dialog>, focus trap, Esc / scrim / swipe to close; focus goes to
 * [data-autofocus] and returns to the opener). The sheet code is heavy: import this file only from screens that load
 * on demand, never from App or Home.
 */

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  const id = useId();
  const t = useT();
  return (
    <BottomSheet
      isOpen={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      label={textOf(title)}
      height="hug"
      padding={4}
      {...({ className: 'sk-sheet2' } as object)}
    >
      <VStack gap={3}>
        <HStack gap={3} vAlign="center" hAlign="between" className="sk-sheet2__head">
          <Heading level={2} id={id} className="sk-sheet2__title">
            {title}
          </Heading>
          <IconButton
            label={t('close')}
            variant="secondary"
            size="lg"
            icon={<X size={20} strokeWidth={STROKE} aria-hidden="true" />}
            onClick={onClose}
          />
        </HStack>
        {children}
      </VStack>
    </BottomSheet>
  );
}

export function ConfirmSheet({
  open,
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <VStack gap={5}>
        <Text type="large" color="secondary" weight="normal" textWrap="pretty" display="block">
          {text}
        </Text>
        <VStack gap={3}>
          <AxButton
            label={confirmLabel}
            variant="destructive"
            size="lg"
            width="100%"
            icon={<Trash2 size={20} strokeWidth={STROKE} aria-hidden="true" />}
            onClick={onConfirm}
          />
          <AxButton label={t('cancel')} variant="secondary" size="lg" width="100%" data-autofocus onClick={onClose} />
        </VStack>
      </VStack>
    </Sheet>
  );
}
