import type { FloorPlanLayout } from './layoutSchema';

export const SAMPLE_LAYOUTS: FloorPlanLayout[] = [
  {
    id: 'courtyard-loft',
    name: 'Courtyard Loft',
    subtitle: '12.0m × 9.0m · 1-Bedroom Apartment',
    floorWidthM: 12.0,
    floorDepthM: 9.0,
    wallHeightM: 2.75,
    sourceType: 'sample',
    summary:
      'Open-plan living and dining space with an island kitchen, corner glazing along the south wall, private bedroom suite, and tiled bath.',
    rooms: [
      { id: 'r-living', name: 'Living Room', type: 'living', x: 60, y: 80, width: 420, depth: 500 },
      { id: 'r-dining', name: 'Dining Area', type: 'dining', x: 60, y: 580, width: 290, depth: 340 },
      { id: 'r-kitchen', name: 'Kitchen', type: 'kitchen', x: 350, y: 580, width: 270, depth: 340 },
      { id: 'r-hall', name: 'Entry Hall', type: 'hallway', x: 480, y: 80, width: 140, depth: 500 },
      { id: 'r-bed', name: 'Primary Bedroom', type: 'bedroom', x: 620, y: 80, width: 320, depth: 470 },
      { id: 'r-bath', name: 'Bathroom', type: 'bathroom', x: 620, y: 550, width: 320, depth: 370 },
    ],
    walls: [
      // Exterior perimeter
      { id: 'w-ext-n', x1: 60, y1: 80, x2: 940, y2: 80, thickness: 0.22, height: 2.75, exterior: true },
      { id: 'w-ext-s', x1: 60, y1: 920, x2: 940, y2: 920, thickness: 0.22, height: 2.75, exterior: true },
      { id: 'w-ext-w', x1: 60, y1: 80, x2: 60, y2: 920, thickness: 0.22, height: 2.75, exterior: true },
      { id: 'w-ext-e', x1: 940, y1: 80, x2: 940, y2: 920, thickness: 0.22, height: 2.75, exterior: true },
      // Interior partitions
      { id: 'w-bed-w1', x1: 620, y1: 80, x2: 620, y2: 330, thickness: 0.14, height: 2.75 },
      { id: 'w-bed-w2', x1: 620, y1: 440, x2: 620, y2: 640, thickness: 0.14, height: 2.75 },
      { id: 'w-bed-w3', x1: 620, y1: 750, x2: 620, y2: 920, thickness: 0.14, height: 2.75 },
      { id: 'w-bath-n', x1: 620, y1: 550, x2: 940, y2: 550, thickness: 0.14, height: 2.75 },
    ],
    objects: [
      // Windows & Doors
      { id: 'o-win-1', label: 'Living Window', category: 'window', roomName: 'Living Room', x: 245, y: 80, width: 170, depth: 24, height: 1.45, rotation: 0, confidence: 0.97, color: '#7BA7C2', source: 'sample' },
      { id: 'o-win-2', label: 'West Picture Window', category: 'window', roomName: 'Living Room', x: 60, y: 310, width: 165, depth: 24, height: 1.5, rotation: 90, confidence: 0.96, color: '#7BA7C2', source: 'sample' },
      { id: 'o-win-3', label: 'Bedroom Window', category: 'window', roomName: 'Primary Bedroom', x: 785, y: 80, width: 160, depth: 24, height: 1.45, rotation: 0, confidence: 0.95, color: '#7BA7C2', source: 'sample' },
      { id: 'o-win-4', label: 'Kitchen Window', category: 'window', roomName: 'Kitchen', x: 485, y: 920, width: 140, depth: 24, height: 1.25, rotation: 0, confidence: 0.94, color: '#7BA7C2', source: 'sample' },
      { id: 'o-door-entry', label: 'Entry Door', category: 'door', roomName: 'Entry Hall', x: 548, y: 80, width: 82, depth: 24, height: 2.1, rotation: 0, confidence: 0.96, color: '#7F5C42', source: 'sample' },
      { id: 'o-door-bed', label: 'Bedroom Door', category: 'door', roomName: 'Primary Bedroom', x: 620, y: 385, width: 100, depth: 22, height: 2.1, rotation: 90, confidence: 0.95, color: '#8B684C', source: 'sample' },
      { id: 'o-door-bath', label: 'Bathroom Door', category: 'door', roomName: 'Bathroom', x: 620, y: 695, width: 100, depth: 22, height: 2.1, rotation: 90, confidence: 0.94, color: '#8B684C', source: 'sample' },

      // Living Room
      { id: 'o-rug-liv', label: 'Woven Area Rug', category: 'rug', roomName: 'Living Room', x: 265, y: 325, width: 250, depth: 230, height: 0.03, rotation: 0, confidence: 0.91, color: '#CBC3B6', source: 'sample' },
      { id: 'o-sofa-1', label: 'Three-Seat Sofa', category: 'sofa', roomName: 'Living Room', x: 265, y: 205, width: 200, depth: 102, height: 0.84, rotation: 0, confidence: 0.98, color: '#4E5D6C', source: 'sample' },
      { id: 'o-armchair', label: 'Lounge Chair', category: 'armchair', roomName: 'Living Room', x: 145, y: 365, width: 78, depth: 92, height: 0.8, rotation: 75, confidence: 0.93, color: '#A5754F', source: 'sample' },
      { id: 'o-coffee', label: 'Coffee Table', category: 'coffee_table', roomName: 'Living Room', x: 270, y: 345, width: 108, depth: 66, height: 0.42, rotation: 0, confidence: 0.96, color: '#8F6A49', source: 'sample' },
      { id: 'o-tv', label: 'Media Console', category: 'tv_unit', roomName: 'Living Room', x: 270, y: 495, width: 155, depth: 48, height: 0.54, rotation: 180, confidence: 0.95, color: '#3F464F', source: 'sample' },
      { id: 'o-lamp-1', label: 'Floor Lamp', category: 'lamp', roomName: 'Living Room', x: 112, y: 155, width: 38, depth: 46, height: 1.62, rotation: 0, confidence: 0.89, color: '#D3B27E', source: 'sample' },
      { id: 'o-plant-1', label: 'Fiddle Leaf Plant', category: 'plant', roomName: 'Living Room', x: 425, y: 150, width: 48, depth: 56, height: 1.32, rotation: 0, confidence: 0.9, color: '#4C7A52', source: 'sample' },

      // Dining Area
      { id: 'o-dining-tbl', label: 'Dining Table', category: 'dining_table', roomName: 'Dining Area', x: 205, y: 740, width: 155, depth: 102, height: 0.76, rotation: 0, confidence: 0.97, color: '#9C734E', source: 'sample' },
      { id: 'o-dchair-1', label: 'Dining Chair N1', category: 'chair', roomName: 'Dining Area', x: 165, y: 662, width: 42, depth: 50, height: 0.84, rotation: 0, confidence: 0.92, color: '#4B5563', source: 'sample' },
      { id: 'o-dchair-2', label: 'Dining Chair N2', category: 'chair', roomName: 'Dining Area', x: 245, y: 662, width: 42, depth: 50, height: 0.84, rotation: 0, confidence: 0.92, color: '#4B5563', source: 'sample' },
      { id: 'o-dchair-3', label: 'Dining Chair S1', category: 'chair', roomName: 'Dining Area', x: 165, y: 818, width: 42, depth: 50, height: 0.84, rotation: 180, confidence: 0.92, color: '#4B5563', source: 'sample' },
      { id: 'o-dchair-4', label: 'Dining Chair S2', category: 'chair', roomName: 'Dining Area', x: 245, y: 818, width: 42, depth: 50, height: 0.84, rotation: 180, confidence: 0.92, color: '#4B5563', source: 'sample' },

      // Kitchen (non-overlapping stove, counter run, and fridge)
      { id: 'o-k-counter', label: 'Counter Run', category: 'kitchen_counter', roomName: 'Kitchen', x: 492, y: 874, width: 96, depth: 66, height: 0.92, rotation: 180, confidence: 0.97, color: '#61707D', source: 'sample' },
      { id: 'o-stove', label: 'Induction Range', category: 'stove', roomName: 'Kitchen', x: 404, y: 874, width: 64, depth: 66, height: 0.93, rotation: 180, confidence: 0.96, color: '#374151', source: 'sample' },
      { id: 'o-fridge', label: 'French-Door Fridge', category: 'fridge', roomName: 'Kitchen', x: 580, y: 868, width: 70, depth: 82, height: 1.92, rotation: 180, confidence: 0.97, color: '#9AA5B2', source: 'sample' },
      { id: 'o-island', label: 'Kitchen Island', category: 'kitchen_island', roomName: 'Kitchen', x: 485, y: 695, width: 162, depth: 92, height: 0.92, rotation: 0, confidence: 0.95, color: '#556674', source: 'sample' },

      // Primary Bedroom
      { id: 'o-bed', label: 'Queen Bed', category: 'bed', roomName: 'Primary Bedroom', x: 805, y: 315, width: 158, depth: 222, height: 0.96, rotation: 90, confidence: 0.98, color: '#8A959E', source: 'sample' },
      { id: 'o-ns-1', label: 'Nightstand North', category: 'nightstand', roomName: 'Primary Bedroom', x: 896, y: 192, width: 42, depth: 48, height: 0.54, rotation: 90, confidence: 0.92, color: '#8C6746', source: 'sample' },
      { id: 'o-ns-2', label: 'Nightstand South', category: 'nightstand', roomName: 'Primary Bedroom', x: 896, y: 438, width: 42, depth: 48, height: 0.54, rotation: 90, confidence: 0.92, color: '#8C6746', source: 'sample' },
      { id: 'o-wardrobe', label: 'Built-in Wardrobe', category: 'wardrobe', roomName: 'Primary Bedroom', x: 678, y: 180, width: 52, depth: 170, height: 2.2, rotation: 0, confidence: 0.94, color: '#A89F92', source: 'sample' },
      { id: 'o-plant-2', label: 'Corner Plant', category: 'plant', roomName: 'Primary Bedroom', x: 675, y: 488, width: 42, depth: 50, height: 1.08, rotation: 0, confidence: 0.88, color: '#4E7A55', source: 'sample' },

      // Bathroom
      { id: 'o-tub', label: 'Soaking Bathtub', category: 'bathtub', roomName: 'Bathroom', x: 855, y: 865, width: 148, depth: 82, height: 0.6, rotation: 0, confidence: 0.96, color: '#E8EDF2', source: 'sample' },
      { id: 'o-shower', label: 'Glass Shower', category: 'shower', roomName: 'Bathroom', x: 878, y: 632, width: 92, depth: 120, height: 2.08, rotation: 0, confidence: 0.94, color: '#B7CEDE', source: 'sample' },
      { id: 'o-toilet', label: 'Toilet', category: 'toilet', roomName: 'Bathroom', x: 750, y: 610, width: 42, depth: 76, height: 0.78, rotation: 0, confidence: 0.96, color: '#ECEFF3', source: 'sample' },
      { id: 'o-vanity', label: 'Double Vanity', category: 'vanity', roomName: 'Bathroom', x: 702, y: 815, width: 96, depth: 56, height: 0.88, rotation: 90, confidence: 0.95, color: '#7D6046', source: 'sample' },
    ],
  },
  {
    id: 'design-studio',
    name: 'Design Studio',
    subtitle: '14.0m × 10.0m · Creative Office Floor',
    floorWidthM: 14.0,
    floorDepthM: 10.0,
    wallHeightM: 2.95,
    sourceType: 'sample',
    summary:
      'Collaborative architecture office with four twin desks, glass-walled conference room, client lounge seating, pantry counter, and restroom.',
    rooms: [
      { id: 'ds-work', name: 'Desk Bay', type: 'office', x: 55, y: 75, width: 515, depth: 540 },
      { id: 'ds-conf', name: 'Conference Room', type: 'conference', x: 570, y: 75, width: 375, depth: 430 },
      { id: 'ds-lounge', name: 'Client Lounge', type: 'living', x: 55, y: 615, width: 455, depth: 310 },
      { id: 'ds-pantry', name: 'Pantry', type: 'kitchen', x: 510, y: 615, width: 250, depth: 310 },
      { id: 'ds-wc', name: 'Restroom', type: 'bathroom', x: 760, y: 505, width: 185, depth: 420 },
    ],
    walls: [
      { id: 'dw-n', x1: 55, y1: 75, x2: 945, y2: 75, thickness: 0.22, height: 2.95, exterior: true },
      { id: 'dw-s', x1: 55, y1: 925, x2: 945, y2: 925, thickness: 0.22, height: 2.95, exterior: true },
      { id: 'dw-w', x1: 55, y1: 75, x2: 55, y2: 925, thickness: 0.22, height: 2.95, exterior: true },
      { id: 'dw-e', x1: 945, y1: 75, x2: 945, y2: 925, thickness: 0.22, height: 2.95, exterior: true },
      { id: 'dw-c1', x1: 570, y1: 75, x2: 570, y2: 295, thickness: 0.14, height: 2.95 },
      { id: 'dw-c2', x1: 570, y1: 400, x2: 570, y2: 505, thickness: 0.14, height: 2.95 },
      { id: 'dw-c3', x1: 570, y1: 505, x2: 945, y2: 505, thickness: 0.14, height: 2.95 },
      { id: 'dw-wc', x1: 760, y1: 505, x2: 760, y2: 675, thickness: 0.14, height: 2.95 },
      { id: 'dw-wc2', x1: 760, y1: 785, x2: 760, y2: 925, thickness: 0.14, height: 2.95 },
    ],
    objects: [
      { id: 'do-w1', label: 'North Ribbon Window', category: 'window', roomName: 'Desk Bay', x: 310, y: 75, width: 290, depth: 22, height: 1.7, rotation: 0, confidence: 0.97, color: '#7BA7C2', source: 'sample' },
      { id: 'do-w2', label: 'Boardroom Window', category: 'window', roomName: 'Conference Room', x: 755, y: 75, width: 210, depth: 22, height: 1.7, rotation: 0, confidence: 0.96, color: '#7BA7C2', source: 'sample' },
      { id: 'do-d1', label: 'Conference Door', category: 'door', roomName: 'Conference Room', x: 570, y: 348, width: 92, depth: 20, height: 2.2, rotation: 90, confidence: 0.94, color: '#7F5C42', source: 'sample' },
      { id: 'do-d2', label: 'Main Entrance', category: 'door', roomName: 'Client Lounge', x: 185, y: 925, width: 92, depth: 22, height: 2.2, rotation: 0, confidence: 0.95, color: '#7F5C42', source: 'sample' },
      { id: 'do-d3', label: 'Restroom Door', category: 'door', roomName: 'Restroom', x: 760, y: 730, width: 90, depth: 20, height: 2.1, rotation: 90, confidence: 0.94, color: '#8B684C', source: 'sample' },

      // Desks & Chairs
      { id: 'do-desk-1', label: 'Desk A', category: 'desk', roomName: 'Desk Bay', x: 185, y: 255, width: 120, depth: 75, height: 0.75, rotation: 0, confidence: 0.97, color: '#C5AA8B', source: 'sample' },
      { id: 'do-desk-2', label: 'Desk B', category: 'desk', roomName: 'Desk Bay', x: 350, y: 255, width: 120, depth: 75, height: 0.75, rotation: 0, confidence: 0.97, color: '#C5AA8B', source: 'sample' },
      { id: 'do-desk-3', label: 'Desk C', category: 'desk', roomName: 'Desk Bay', x: 185, y: 410, width: 120, depth: 75, height: 0.75, rotation: 180, confidence: 0.97, color: '#C5AA8B', source: 'sample' },
      { id: 'do-desk-4', label: 'Desk D', category: 'desk', roomName: 'Desk Bay', x: 350, y: 410, width: 120, depth: 75, height: 0.75, rotation: 180, confidence: 0.97, color: '#C5AA8B', source: 'sample' },
      { id: 'do-ch-1', label: 'Task Chair A', category: 'chair', roomName: 'Desk Bay', x: 185, y: 185, width: 38, depth: 50, height: 0.88, rotation: 0, confidence: 0.92, color: '#374151', source: 'sample' },
      { id: 'do-ch-2', label: 'Task Chair B', category: 'chair', roomName: 'Desk Bay', x: 350, y: 185, width: 38, depth: 50, height: 0.88, rotation: 0, confidence: 0.92, color: '#374151', source: 'sample' },
      { id: 'do-ch-3', label: 'Task Chair C', category: 'chair', roomName: 'Desk Bay', x: 185, y: 480, width: 38, depth: 50, height: 0.88, rotation: 180, confidence: 0.92, color: '#374151', source: 'sample' },
      { id: 'do-ch-4', label: 'Task Chair D', category: 'chair', roomName: 'Desk Bay', x: 350, y: 480, width: 38, depth: 50, height: 0.88, rotation: 180, confidence: 0.92, color: '#374151', source: 'sample' },
      { id: 'do-shelf', label: 'Material Library Shelf', category: 'bookshelf', roomName: 'Desk Bay', x: 100, y: 550, width: 34, depth: 170, height: 2.05, rotation: 0, confidence: 0.93, color: '#7B6046', source: 'sample' },

      // Conference room
      { id: 'do-conf-tbl', label: 'Conference Table', category: 'dining_table', roomName: 'Conference Room', x: 758, y: 295, width: 205, depth: 112, height: 0.76, rotation: 0, confidence: 0.98, color: '#7B5E42', source: 'sample' },
      { id: 'do-cc-1', label: 'Seat 1', category: 'chair', roomName: 'Conference Room', x: 695, y: 210, width: 38, depth: 48, height: 0.85, rotation: 0, confidence: 0.91, color: '#475569', source: 'sample' },
      { id: 'do-cc-2', label: 'Seat 2', category: 'chair', roomName: 'Conference Room', x: 760, y: 210, width: 38, depth: 48, height: 0.85, rotation: 0, confidence: 0.91, color: '#475569', source: 'sample' },
      { id: 'do-cc-3', label: 'Seat 3', category: 'chair', roomName: 'Conference Room', x: 825, y: 210, width: 38, depth: 48, height: 0.85, rotation: 0, confidence: 0.91, color: '#475569', source: 'sample' },
      { id: 'do-cc-4', label: 'Seat 4', category: 'chair', roomName: 'Conference Room', x: 695, y: 380, width: 38, depth: 48, height: 0.85, rotation: 180, confidence: 0.91, color: '#475569', source: 'sample' },
      { id: 'do-cc-5', label: 'Seat 5', category: 'chair', roomName: 'Conference Room', x: 760, y: 380, width: 38, depth: 48, height: 0.85, rotation: 180, confidence: 0.91, color: '#475569', source: 'sample' },
      { id: 'do-cc-6', label: 'Seat 6', category: 'chair', roomName: 'Conference Room', x: 825, y: 380, width: 38, depth: 48, height: 0.85, rotation: 180, confidence: 0.91, color: '#475569', source: 'sample' },

      // Client Lounge
      { id: 'do-rug', label: 'Lounge Rug', category: 'rug', roomName: 'Client Lounge', x: 315, y: 745, width: 225, depth: 175, height: 0.03, rotation: 0, confidence: 0.9, color: '#C5C1B8', source: 'sample' },
      { id: 'do-sofa', label: 'Reception Sofa', category: 'sofa', roomName: 'Client Lounge', x: 315, y: 695, width: 175, depth: 88, height: 0.82, rotation: 0, confidence: 0.97, color: '#3F5364', source: 'sample' },
      { id: 'do-ct', label: 'Low Table', category: 'coffee_table', roomName: 'Client Lounge', x: 315, y: 805, width: 92, depth: 56, height: 0.4, rotation: 0, confidence: 0.94, color: '#96704C', source: 'sample' },
      { id: 'do-plant', label: 'Ficus Tree', category: 'plant', roomName: 'Client Lounge', x: 468, y: 675, width: 42, depth: 55, height: 1.48, rotation: 0, confidence: 0.92, color: '#4B7850', source: 'sample' },

      // Pantry
      { id: 'do-pan-cnt', label: 'Coffee Bar', category: 'kitchen_counter', roomName: 'Pantry', x: 632, y: 878, width: 158, depth: 62, height: 0.92, rotation: 180, confidence: 0.95, color: '#D6D9DE', source: 'sample' },
      { id: 'do-fridge', label: 'Beverage Fridge', category: 'fridge', roomName: 'Pantry', x: 540, y: 870, width: 62, depth: 72, height: 1.85, rotation: 180, confidence: 0.94, color: '#B4BCC6', source: 'sample' },

      // Restroom
      { id: 'do-wc', label: 'Toilet', category: 'toilet', roomName: 'Restroom', x: 875, y: 580, width: 34, depth: 66, height: 0.78, rotation: 0, confidence: 0.96, color: '#F1F3F5', source: 'sample' },
      { id: 'do-van', label: 'Wash Vanity', category: 'vanity', roomName: 'Restroom', x: 882, y: 825, width: 85, depth: 48, height: 0.86, rotation: 90, confidence: 0.95, color: '#8C7055', source: 'sample' },
    ],
  },
  {
    id: 'garden-residence',
    name: 'Garden Residence',
    subtitle: '15.0m × 11.0m · Two-Bedroom Villa',
    floorWidthM: 15.0,
    floorDepthM: 11.0,
    wallHeightM: 2.85,
    sourceType: 'sample',
    summary:
      'Family residence with a central great room, dining zone, L-shaped kitchen, dual bedrooms flanking a hallway, and patio terrace.',
    rooms: [
      { id: 'gr-bed1', name: 'Master Suite', type: 'bedroom', x: 60, y: 75, width: 290, depth: 420 },
      { id: 'gr-bath1', name: 'En-suite Bath', type: 'bathroom', x: 60, y: 495, width: 290, depth: 245 },
      { id: 'gr-living', name: 'Great Room', type: 'living', x: 350, y: 75, width: 365, depth: 465 },
      { id: 'gr-dining', name: 'Dining', type: 'dining', x: 350, y: 540, width: 365, depth: 200 },
      { id: 'gr-kitchen', name: 'Kitchen', type: 'kitchen', x: 350, y: 740, width: 365, depth: 185 },
      { id: 'gr-bed2', name: 'Guest Bedroom', type: 'bedroom', x: 715, y: 75, width: 230, depth: 465 },
      { id: 'gr-terrace', name: 'Garden Terrace', type: 'terrace', x: 715, y: 540, width: 230, depth: 385 },
    ],
    walls: [
      { id: 'gw-n', x1: 60, y1: 75, x2: 945, y2: 75, thickness: 0.22, height: 2.85, exterior: true },
      { id: 'gw-s', x1: 60, y1: 925, x2: 715, y2: 925, thickness: 0.22, height: 2.85, exterior: true },
      { id: 'gw-w', x1: 60, y1: 75, x2: 60, y2: 925, thickness: 0.22, height: 2.85, exterior: true },
      { id: 'gw-e1', x1: 945, y1: 75, x2: 945, y2: 540, thickness: 0.22, height: 2.85, exterior: true },
      { id: 'gw-p1', x1: 350, y1: 75, x2: 350, y2: 310, thickness: 0.14, height: 2.85 },
      { id: 'gw-p2', x1: 350, y1: 410, x2: 350, y2: 600, thickness: 0.14, height: 2.85 },
      { id: 'gw-p3', x1: 350, y1: 700, x2: 350, y2: 925, thickness: 0.14, height: 2.85 },
      { id: 'gw-b1', x1: 60, y1: 495, x2: 350, y2: 495, thickness: 0.14, height: 2.85 },
      { id: 'gw-b2', x1: 715, y1: 75, x2: 715, y2: 330, thickness: 0.14, height: 2.85 },
      { id: 'gw-b3', x1: 715, y1: 430, x2: 715, y2: 925, thickness: 0.2, height: 2.85 },
      { id: 'gw-b4', x1: 715, y1: 540, x2: 945, y2: 540, thickness: 0.2, height: 2.85 },
    ],
    objects: [
      { id: 'go-w1', label: 'Master Window', category: 'window', roomName: 'Master Suite', x: 205, y: 75, width: 140, depth: 20, height: 1.45, rotation: 0, confidence: 0.96, color: '#7BA7C2', source: 'sample' },
      { id: 'go-w2', label: 'Great Room Window', category: 'window', roomName: 'Great Room', x: 530, y: 75, width: 200, depth: 20, height: 1.65, rotation: 0, confidence: 0.97, color: '#7BA7C2', source: 'sample' },
      { id: 'go-w3', label: 'Guest Window', category: 'window', roomName: 'Guest Bedroom', x: 830, y: 75, width: 120, depth: 20, height: 1.45, rotation: 0, confidence: 0.95, color: '#7BA7C2', source: 'sample' },
      { id: 'go-d1', label: 'Master Door', category: 'door', roomName: 'Master Suite', x: 350, y: 360, width: 90, depth: 18, height: 2.1, rotation: 90, confidence: 0.95, color: '#8B684C', source: 'sample' },
      { id: 'go-d2', label: 'Guest Door', category: 'door', roomName: 'Guest Bedroom', x: 715, y: 380, width: 90, depth: 18, height: 2.1, rotation: 90, confidence: 0.95, color: '#8B684C', source: 'sample' },
      { id: 'go-d3', label: 'Terrace Door', category: 'door', roomName: 'Garden Terrace', x: 715, y: 695, width: 110, depth: 22, height: 2.2, rotation: 90, confidence: 0.96, color: '#6E7F91', source: 'sample' },

      { id: 'go-bed1', label: 'King Bed', category: 'bed', roomName: 'Master Suite', x: 195, y: 245, width: 145, depth: 190, height: 0.98, rotation: 0, confidence: 0.98, color: '#DDD7CC', source: 'sample' },
      { id: 'go-ward1', label: 'Master Closet', category: 'wardrobe', roomName: 'Master Suite', x: 105, y: 420, width: 120, depth: 50, height: 2.15, rotation: 0, confidence: 0.93, color: '#CFC8BC', source: 'sample' },
      { id: 'go-tub', label: 'Bathtub', category: 'bathtub', roomName: 'En-suite Bath', x: 155, y: 665, width: 120, depth: 70, height: 0.58, rotation: 0, confidence: 0.95, color: '#F0F4F7', source: 'sample' },
      { id: 'go-toilet', label: 'Toilet', category: 'toilet', roomName: 'En-suite Bath', x: 270, y: 555, width: 32, depth: 60, height: 0.78, rotation: 0, confidence: 0.95, color: '#F1F3F5', source: 'sample' },
      { id: 'go-vanity', label: 'Bath Vanity', category: 'vanity', roomName: 'En-suite Bath', x: 135, y: 545, width: 85, depth: 46, height: 0.86, rotation: 0, confidence: 0.95, color: '#8C7055', source: 'sample' },

      { id: 'go-rug', label: 'Living Rug', category: 'rug', roomName: 'Great Room', x: 530, y: 315, width: 225, depth: 205, height: 0.03, rotation: 0, confidence: 0.91, color: '#C9C2B6', source: 'sample' },
      { id: 'go-sofa', label: 'Grand Sofa', category: 'sofa', roomName: 'Great Room', x: 530, y: 215, width: 175, depth: 82, height: 0.84, rotation: 0, confidence: 0.98, color: '#536270', source: 'sample' },
      { id: 'go-ct', label: 'Coffee Table', category: 'coffee_table', roomName: 'Great Room', x: 530, y: 335, width: 92, depth: 56, height: 0.4, rotation: 0, confidence: 0.95, color: '#8C6849', source: 'sample' },
      { id: 'go-tv', label: 'Media Console', category: 'tv_unit', roomName: 'Great Room', x: 530, y: 455, width: 130, depth: 38, height: 0.52, rotation: 180, confidence: 0.94, color: '#3F464F', source: 'sample' },

      { id: 'go-dt', label: 'Family Dining Table', category: 'dining_table', roomName: 'Dining', x: 530, y: 635, width: 150, depth: 88, height: 0.76, rotation: 0, confidence: 0.97, color: '#9C7654', source: 'sample' },
      { id: 'go-isl', label: 'Kitchen Island', category: 'kitchen_island', roomName: 'Kitchen', x: 530, y: 790, width: 145, depth: 75, height: 0.92, rotation: 0, confidence: 0.96, color: '#CFD4D9', source: 'sample' },
      { id: 'go-cnt', label: 'Perimeter Counter', category: 'kitchen_counter', roomName: 'Kitchen', x: 530, y: 885, width: 195, depth: 58, height: 0.92, rotation: 180, confidence: 0.96, color: '#D6D9DD', source: 'sample' },
      { id: 'go-fridge', label: 'Refrigerator', category: 'fridge', roomName: 'Kitchen', x: 665, y: 880, width: 60, depth: 66, height: 1.9, rotation: 180, confidence: 0.95, color: '#B4BCC6', source: 'sample' },

      { id: 'go-bed2', label: 'Double Bed', category: 'bed', roomName: 'Guest Bedroom', x: 830, y: 265, width: 112, depth: 175, height: 0.92, rotation: 0, confidence: 0.97, color: '#D8D4CC', source: 'sample' },
      { id: 'go-p1', label: 'Terrace Olive Tree', category: 'plant', roomName: 'Garden Terrace', x: 885, y: 605, width: 42, depth: 54, height: 1.55, rotation: 0, confidence: 0.9, color: '#507952', source: 'sample' },
      { id: 'go-p2', label: 'Terrace Planter', category: 'plant', roomName: 'Garden Terrace', x: 885, y: 865, width: 42, depth: 54, height: 1.15, rotation: 0, confidence: 0.89, color: '#507952', source: 'sample' },
    ],
  },
  {
    id: 'hillside-garage',
    name: 'Hillside Garage',
    subtitle: '16.0m × 12.0m · Garage, Pool & Garden',
    floorWidthM: 16.0,
    floorDepthM: 12.0,
    wallHeightM: 2.8,
    sourceType: 'sample',
    summary:
      'Residence with attached garage holding a sedan and motorcycle, laundry and fitness zone, living room with fireplace, pool deck, and garden yard.',
    rooms: [
      { id: 'hg-garage', name: 'Garage', type: 'garage', x: 50, y: 70, width: 340, depth: 500 },
      { id: 'hg-laundry', name: 'Laundry & Gym', type: 'laundry', x: 50, y: 570, width: 340, depth: 360 },
      { id: 'hg-living', name: 'Living Room', type: 'living', x: 390, y: 70, width: 340, depth: 500 },
      { id: 'hg-kitchen', name: 'Kitchen & Dining', type: 'kitchen', x: 390, y: 570, width: 340, depth: 360 },
      { id: 'hg-pool-deck', name: 'Pool Deck', type: 'pool_deck', x: 730, y: 70, width: 220, depth: 530 },
      { id: 'hg-garden', name: 'Garden', type: 'garden', x: 730, y: 600, width: 220, depth: 330 },
    ],
    walls: [
      { id: 'hw-n1', x1: 50, y1: 70, x2: 118, y2: 70, thickness: 0.22, height: 2.8, exterior: true },
      { id: 'hw-n2', x1: 322, y1: 70, x2: 730, y2: 70, thickness: 0.22, height: 2.8, exterior: true },
      { id: 'hw-w', x1: 50, y1: 70, x2: 50, y2: 930, thickness: 0.22, height: 2.8, exterior: true },
      { id: 'hw-s', x1: 50, y1: 930, x2: 730, y2: 930, thickness: 0.22, height: 2.8, exterior: true },
      { id: 'hw-e1', x1: 730, y1: 70, x2: 730, y2: 300, thickness: 0.22, height: 2.8, exterior: true },
      { id: 'hw-e2', x1: 730, y1: 400, x2: 730, y2: 930, thickness: 0.22, height: 2.8, exterior: true },
      { id: 'hw-p1', x1: 390, y1: 70, x2: 390, y2: 420, thickness: 0.16, height: 2.8 },
      { id: 'hw-p2', x1: 390, y1: 510, x2: 390, y2: 930, thickness: 0.16, height: 2.8 },
      { id: 'hw-l1', x1: 50, y1: 570, x2: 170, y2: 570, thickness: 0.14, height: 2.8 },
      { id: 'hw-l2', x1: 270, y1: 570, x2: 390, y2: 570, thickness: 0.14, height: 2.8 },
      { id: 'hw-k1', x1: 390, y1: 570, x2: 515, y2: 570, thickness: 0.14, height: 2.8 },
    ],
    objects: [
      { id: 'ho-gd', label: 'Garage Door', category: 'garage_door', roomName: 'Garage', x: 220, y: 70, width: 204, depth: 22, height: 2.25, rotation: 0, confidence: 0.97, color: '#64748B', source: 'sample' },
      { id: 'ho-car', label: 'Sedan Car', category: 'car', roomName: 'Garage', x: 162, y: 325, width: 118, depth: 360, height: 1.5, rotation: 180, confidence: 0.98, color: '#3B5978', source: 'sample' },
      { id: 'ho-moto', label: 'Motorcycle', category: 'motorcycle', roomName: 'Garage', x: 312, y: 320, width: 48, depth: 172, height: 1.15, rotation: 180, confidence: 0.94, color: '#B91C1C', source: 'sample' },
      { id: 'ho-d1', label: 'Laundry Door', category: 'door', roomName: 'Laundry & Gym', x: 220, y: 570, width: 92, depth: 20, height: 2.1, rotation: 0, confidence: 0.95, color: '#8B684C', source: 'sample' },
      { id: 'ho-d2', label: 'Garage Entry Door', category: 'door', roomName: 'Garage', x: 390, y: 465, width: 88, depth: 20, height: 2.1, rotation: 90, confidence: 0.94, color: '#8B684C', source: 'sample' },
      { id: 'ho-d3', label: 'Pool Deck Door', category: 'door', roomName: 'Pool Deck', x: 730, y: 350, width: 94, depth: 20, height: 2.2, rotation: 90, confidence: 0.96, color: '#64748B', source: 'sample' },
      { id: 'ho-w1', label: 'Living Picture Window', category: 'window', roomName: 'Living Room', x: 560, y: 70, width: 168, depth: 22, height: 1.5, rotation: 0, confidence: 0.96, color: '#7BA7C2', source: 'sample' },

      { id: 'ho-washer', label: 'Front-Load Washer', category: 'washer', roomName: 'Laundry & Gym', x: 108, y: 868, width: 46, depth: 60, height: 0.88, rotation: 180, confidence: 0.95, color: '#E5E9EF', source: 'sample' },
      { id: 'ho-dryer', label: 'Tumble Dryer', category: 'dryer', roomName: 'Laundry & Gym', x: 166, y: 868, width: 46, depth: 60, height: 0.88, rotation: 180, confidence: 0.94, color: '#DCE2E9', source: 'sample' },
      { id: 'ho-gym', label: 'Treadmill', category: 'gym_equipment', roomName: 'Laundry & Gym', x: 300, y: 760, width: 58, depth: 162, height: 1.35, rotation: 180, confidence: 0.93, color: '#3A424D', source: 'sample' },

      { id: 'ho-sofa', label: 'Lounge Sofa', category: 'sofa', roomName: 'Living Room', x: 525, y: 275, width: 142, depth: 78, height: 0.84, rotation: 0, confidence: 0.97, color: '#4E5D6C', source: 'sample' },
      { id: 'ho-ct', label: 'Coffee Table', category: 'coffee_table', roomName: 'Living Room', x: 525, y: 390, width: 78, depth: 50, height: 0.42, rotation: 0, confidence: 0.95, color: '#8C6849', source: 'sample' },
      { id: 'ho-fp', label: 'Hearth Fireplace', category: 'fireplace', roomName: 'Living Room', x: 696, y: 215, width: 92, depth: 42, height: 1.25, rotation: 90, confidence: 0.94, color: '#525866', source: 'sample' },

      { id: 'ho-dt', label: 'Dining Table', category: 'dining_table', roomName: 'Kitchen & Dining', x: 520, y: 695, width: 112, depth: 74, height: 0.76, rotation: 0, confidence: 0.96, color: '#9C7654', source: 'sample' },
      { id: 'ho-cnt', label: 'Kitchen Counter', category: 'kitchen_counter', roomName: 'Kitchen & Dining', x: 545, y: 878, width: 158, depth: 56, height: 0.92, rotation: 180, confidence: 0.96, color: '#5C6C7B', source: 'sample' },
      { id: 'ho-fridge', label: 'Refrigerator', category: 'fridge', roomName: 'Kitchen & Dining', x: 668, y: 870, width: 54, depth: 66, height: 1.9, rotation: 180, confidence: 0.95, color: '#9AA5B2', source: 'sample' },

      { id: 'ho-pool', label: 'Lap Pool', category: 'pool', roomName: 'Pool Deck', x: 842, y: 285, width: 150, depth: 310, height: 0.18, rotation: 0, confidence: 0.98, color: '#38A3C7', source: 'sample' },
      { id: 'ho-umb', label: 'Patio Umbrella', category: 'patio_umbrella', roomName: 'Pool Deck', x: 842, y: 525, width: 122, depth: 122, height: 2.3, rotation: 0, confidence: 0.92, color: '#D6CEBE', source: 'sample' },
      { id: 'ho-bench', label: 'Garden Bench', category: 'bench', roomName: 'Garden', x: 815, y: 690, width: 100, depth: 46, height: 0.82, rotation: 180, confidence: 0.91, color: '#8C6746', source: 'sample' },
      { id: 'ho-tree', label: 'Oak Tree', category: 'tree', roomName: 'Garden', x: 882, y: 830, width: 112, depth: 138, height: 3.1, rotation: 0, confidence: 0.93, color: '#3F6B47', source: 'sample' },
      { id: 'ho-bush', label: 'Garden Hedge', category: 'bush', roomName: 'Garden', x: 782, y: 875, width: 82, depth: 46, height: 0.92, rotation: 0, confidence: 0.9, color: '#4B7A4B', source: 'sample' },
    ],
  },
];
