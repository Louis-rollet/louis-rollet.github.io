import { useMemo, useState } from 'react';
import ModelViewer from './ModelViewer';

export interface WeaponPickerIcon {
  src: string;
  width?: number;
  height?: number;
  alt?: string;
}

export interface WeaponPickerOption {
  id: string;
  name: string;
  modelSrc: string;
  icon?: WeaponPickerIcon;
}

export interface WeaponModelPickerProps {
  weapons: WeaponPickerOption[];
  height?: number;
  /** Localizable microcopy (defaults English). */
  optionsLabel?: string;
  loadingLabel?: string;
  unavailableLabel?: string;
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export default function WeaponModelPicker({
  weapons,
  height = 300,
  optionsLabel = 'Choose weapon to preview',
  loadingLabel,
  unavailableLabel,
}: WeaponModelPickerProps) {
  const [activeId, setActiveId] = useState(weapons[0]?.id ?? '');
  const activeWeapon = useMemo(
    () => weapons.find((weapon) => weapon.id === activeId) ?? weapons[0],
    [activeId, weapons]
  );

  if (!activeWeapon) return null;

  return (
    <div className="weapon-picker">
      <div className="weapon-picker-preview">
        <h3 className="weapon-picker-title">{activeWeapon.name}</h3>
        <ModelViewer
          key={activeWeapon.id}
          modelSrc={activeWeapon.modelSrc}
          textureSrc={null}
          label={activeWeapon.name}
          height={height}
          loadingLabel={loadingLabel}
          unavailableLabel={unavailableLabel}
        />
      </div>

      <div className="weapon-picker-options" aria-label={optionsLabel}>
        {weapons.map((weapon) => {
          const isActive = weapon.id === activeWeapon.id;

          return (
            <button
              key={weapon.id}
              type="button"
              className="weapon-picker-option"
              data-active={isActive}
              aria-pressed={isActive}
              onClick={() => setActiveId(weapon.id)}
            >
              <span className="weapon-picker-icon" aria-hidden="true">
                {weapon.icon ? (
                  <img
                    src={weapon.icon.src}
                    alt=""
                    width={weapon.icon.width}
                    height={weapon.icon.height}
                    loading="lazy"
                  />
                ) : (
                  <span className="weapon-picker-missing">{getInitials(weapon.name)}</span>
                )}
              </span>
              <span className="weapon-picker-name">{weapon.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
