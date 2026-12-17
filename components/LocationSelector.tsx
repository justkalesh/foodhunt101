import React, { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { useLocation } from '../contexts/LocationContext';
import { useAuth } from '../contexts/AuthContext';
import { notify } from '../utils/notify';
import Modal from './ui/Modal';
import { Field } from './ui/Field';

interface Props {
  /** Called once the person has picked a place or turned GPS on */
  onPick?: () => void;
}

/** "Where are you?" button. Location is only requested when someone asks for it here. */
const LocationSelector: React.FC<Props> = ({ onPick }) => {
  const { user } = useAuth();
  const { userCoords, selectedLabel, campusLocations, userAddresses, isGPSActive, gpsError, setManualLocation, startGPS, addUserAddress, deleteUserAddress } = useLocation();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const pick = (label: string, latitude: number, longitude: number) => {
    setManualLocation({ latitude, longitude }, label);
    setOpen(false);
    onPick?.();
  };

  const savePlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (!navigator.geolocation) { notify.bad('Your browser can’t share its location.'); return; }
    setSaving(true);
    navigator.geolocation.getCurrentPosition(
      async pos => {
        const ok = await addUserAddress(name.trim(), pos.coords.latitude, pos.coords.longitude);
        setSaving(false);
        if (ok) { setName(''); notify.ok('Place saved.'); } else notify.bad('That place couldn’t be saved. Please try again.');
      },
      err => { setSaving(false); notify.bad(`Couldn’t get your location: ${err.message}`); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <>
      <button className="btn line near" onClick={() => setOpen(true)}>
        <MapPin aria-hidden="true" />{userCoords ? (isGPSActive ? 'Near you' : `Near ${selectedLabel}`) : isGPSActive && !gpsError ? 'Finding you…' : 'Where are you?'}
      </button>
      {open && (
        <Modal title="Where are you?" onClose={() => setOpen(false)}>
          <button className="btn" onClick={() => { startGPS(); setOpen(false); onPick?.(); }}><MapPin aria-hidden="true" />Use my location</button>
          {gpsError && <p className="error">{gpsError}</p>}
          <div>
            <h3>On campus</h3>
            <div className="chips">
              {campusLocations.map(l => <button key={l.id} aria-pressed={!isGPSActive && selectedLabel === l.name} onClick={() => pick(l.name, l.latitude, l.longitude)}>{l.name}</button>)}
            </div>
          </div>
          {user && userAddresses.length > 0 && (
            <div>
              <h3>Saved places</h3>
              <div className="chips">
                {userAddresses.map(a => (
                  <React.Fragment key={a.id}>
                    <button aria-pressed={!isGPSActive && selectedLabel === a.name} onClick={() => pick(a.name, a.latitude, a.longitude)}>{a.name}</button>
                    <button onClick={() => deleteUserAddress(a.id)} aria-label={`Delete ${a.name}`}><X /></button>
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
          {user && (
            <form onSubmit={savePlace}>
              <Field label="Save where you are now as" value={name} onChange={e => setName(e.target.value)} placeholder="My hostel room" maxLength={50} />
              <button className="btn line" disabled={!name.trim() || saving}>{saving ? 'Finding you…' : 'Save this place'}</button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
};

export default LocationSelector;
