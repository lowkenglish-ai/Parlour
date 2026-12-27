import cafeCounterBackdrop from '../assets/game/cafe_counter_backdrop.jpg';
import customerMaya from '../assets/game/customer_maya.jpg';
import customerMarcus from '../assets/game/customer_marcus.jpg';
import customerSofia from '../assets/game/customer_sofia.jpg';
import customerArthur from '../assets/game/customer_arthur.jpg';
import type { CustomerId } from './lastOrderDialogues';

export const CAFE_BACKDROP_URL: string = cafeCounterBackdrop;

export const CUSTOMER_IMAGE_URLS: Record<CustomerId, string> = {
  maya: customerMaya,
  marcus: customerMarcus,
  sofia: customerSofia,
  arthur: customerArthur,
};
