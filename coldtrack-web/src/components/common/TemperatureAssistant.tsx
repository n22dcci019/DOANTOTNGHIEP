import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MessagesSquare } from 'lucide-react';
import { MobileVoiceAssistantPanel } from '../../pages/mobile/MobileVoiceAssistantPanel';
import type { TemperatureRecommendation } from '../../services/mobileApi';
import '../../pages/mobile/mobile.css';
import './temperaturePresets.css';

interface TemperatureAssistantProps {
  product?: string;
  disabled: boolean;
  onSelect: (range: TemperatureRecommendation) => void;
  draftLabel?: string;
}

export function TemperatureAssistant({ product, disabled, onSelect, draftLabel }: TemperatureAssistantProps) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const suggestions = product
    ? ['Gợi ý nhiệt độ cho ' + product]
    : ['Tôm đông lạnh', 'Sữa thanh trùng', 'Thịt mát'];

  useEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    if (element.showModal) element.showModal();
    else element.open = true;
    return () => element.close?.();
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="ct-temperature-assistant"
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <MessagesSquare size={17} aria-hidden />
        Hỏi AI về nhiệt độ
      </button>
      {open && createPortal(
        <dialog
          ref={dialog}
          className="cm-sheet ct-temperature-dialog"
          aria-label="Gợi ý nhiệt độ theo loại hàng"
          onCancel={() => setOpen(false)}
          onKeyDown={event => event.stopPropagation()}
          onClick={event => event.stopPropagation()}
        >
          <MobileVoiceAssistantPanel
            scopeLabel="Nhiệt độ theo loại hàng"
            suggestions={suggestions}
            draftLabel={draftLabel}
            draftDisabled={disabled}
            onUseTemperature={range => {
              onSelect(range);
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />
        </dialog>,
        document.body,
      )}
    </>
  );
}
