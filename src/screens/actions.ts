import { navigate } from '../core/router';
import { newPerson, startScreening } from '../core/store';

/** Start the next person in community health worker mode (keeps the same place — CHWs screen a whole camp). */
export function startNextPerson(place?: string): void {
  startScreening(newPerson(place ? { place } : {}));
  navigate('/profile');
}
