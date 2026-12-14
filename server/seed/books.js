// Original sample titles. Omitted formats are not offered.
function book(title, author, category, description, stock) {
  const formats = Object.entries(stock).map(([format, availableCopies]) => ({ format, availableCopies }))
  return { title, author, category, description, formats }
}

export const books = [
  book('A River of Stars', 'Mira Sen', 'Fiction', 'In this novel a ferryman follows a trail of floating lanterns to a village that disappeared from the maps.', { Paperback: 0, Hardcover: 2 }),
  book('After the Rain', 'Nila Perera', 'Fiction', 'Two sisters inherit a shuttered cinema and one last reel of film during the monsoon.', { Paperback: 4 }),
  book('Atlas of Clouds', 'Evan Reed', 'Academic', 'An introductory weather textbook with field exercises on cloud formation and atmospheric pressure.', { Hardcover: 3, 'E-Book': 5 }),
  book('Between Stations', 'Jun Park', 'Comics', 'A night train picks up an unexpected passenger in this illustrated mystery about a city beneath the tracks.', { Paperback: 3, 'E-Book': 2 }),
  book('Botany in Bloom', 'Iris Vale', 'Academic', 'Study plant anatomy, pollination and seed dispersal with experiments for the classroom.', { Hardcover: 1 }),
  book('City of Kites', 'Arun Dias', 'Fiction', 'A young kite maker enters a festival to find the stranger who taught him to fly.', { Paperback: 5, Hardcover: 1 }),
  book('Deep Blue', 'Lena Costa', 'Non-Fiction', 'A marine biologist records a year spent restoring a coral reef with coastal communities.', { 'E-Book': 4 }),
  book('Everyday Focus', 'Theo Lane', 'Non-Fiction', 'A practical self-help guide to protecting time for creative work through small daily habits.', { Paperback: 0 }),
  book('Field Notes', 'Ada Silva', 'Non-Fiction', 'A biography of a pioneering birdwatcher pieced together from notebooks and family letters.', { Paperback: 2 }),
  book('Geometry of Light', 'Ravi Shah', 'Academic', 'A first course in optics exploring lenses, mirrors and the physics of colour.', { Hardcover: 4, Paperback: 3 }),
  book('Hidden Harbour', 'Rosa Lim', 'Fiction', 'An apprentice cartographer returns to the coast to investigate a missing lighthouse.', { Paperback: 1 }),
  book('Ink and Thunder', 'Max Chen', 'Comics', 'A comic artist draws a storm that escapes the page and sweeps through the neighbourhood.', { Paperback: 2, 'E-Book': 3 }),
  book('Island Kitchens', 'Sara Fernando', 'Non-Fiction', 'Family recipes and oral histories trace the journeys of spices across the Indian Ocean.', { Hardcover: 3 }),
  book('Little Satellites', 'Tara Moon', 'Comics', 'Three tiny robots explore the solar system in search of their lost antenna.', { 'E-Book': 5 }),
  book('Numbers in Nature', 'Amir West', 'Academic', 'Explore mathematical patterns through spirals, branching trees and honeycombs.', { Hardcover: 2, Paperback: 1, 'E-Book': 4 }),
  book('Paper Planets', 'Zoe Hart', 'Comics', 'An origami astronaut folds a new world from the pages of an old diary.', { Paperback: 4 }),
  book('Quiet Streets', 'Omar Bell', 'Fiction', 'A bicycle courier discovers a series of unsigned letters addressed to an empty house.', { Hardcover: 2 }),
  book('Roots of Music', 'Ali Stone', 'Non-Fiction', 'Follow the history of rhythm through interviews with percussionists across three continents.', { Paperback: 2, 'E-Book': 0 }),
  book('The Last Orchard', 'Ella Brook', 'Fiction', 'A gardener must decide whether to sell the family farm or plant one final crop.', { Hardcover: 1, Paperback: 4 }),
  book('Wild Circuits', 'Kai Morgan', 'Comics', 'A forest ranger and a mechanical fox repair a broken network of woodland trails.', { Paperback: 2 }),
]
