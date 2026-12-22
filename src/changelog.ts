// What's new, in plain words for players. The newest release comes first, and
// its version is the app's version (a test keeps package.json in step).
// Developer-facing notes live in CHANGELOG.md.

export interface Release {
  version: string
  /** ISO date of the release. */
  date: string
  /** A short headline for the release. */
  title: string
  /** What changed, written for players. */
  changes: string[]
}

export const CHANGELOG: Release[] = [
  {
    version: '0.76.2',
    date: '2026-12-21',
    title: 'A roomier campaign studio',
    changes: ['For creators: Campaign, heroes and foes use two columns on wide screens, so there is less scrolling.',
      'For creators: on Days, each tile shows its whole picture small, and the open day is split into Words, Picture and What happens, under a bar that stays in view, with buttons for the previous and next day.',
      'For creators: heroes, foes and achievements show a summary while closed, and each achievement shows how it looks on the player\'s shelf.'],
  },
  {
    version: '0.76.1',
    date: '2026-12-21',
    title: 'Seasonal campaigns from the studio',
    changes: ['For creators: a campaign can now start on the 1st of a month every year, like the monthly events. Under Campaign → Calendar, choose "Every year, on the 1st of a month" and pick the month.',
      'For creators: sending a campaign for review keeps it sent when you go back to your campaigns. Before, going back took it back to a draft.',
      'For creators: "Check and send" is now the last section of a campaign.'],
  },
  {
    version: '0.76.0',
    date: '2026-12-21',
    title: 'One table for every campaign',
    changes: ['For creators: the campaign studio lists every campaign in one table, with who owns it and where it is: Draft, Needs review, In review, Needs fixes, Ready to publish, Published or Taken down. Search it, filter it by status or owner, and sort it by any column.',
      'Tick campaigns to act on several at once from the toolbar above the table: export their JSON or delete them, and for admins, start a review, approve, send back as needs fixes with a note, publish, take down or restore.',
      'A Monitoring view shows how each published campaign is playing: runs started and finished, completion, pages played, pages per run, rating and a trend line. Creators now see the numbers for their own campaigns. Choose which columns to show from the Columns menu.'],
  },
  {
    version: '0.75.9',
    date: '2026-12-21',
    title: 'Owned, at a glance',
    changes: ['In the Bookshop, campaigns you own wear an “Owned” ribbon across the corner of their book.'],
  },
  {
    version: '0.75.8',
    date: '2026-12-21',
    title: 'Behind the scenes: campaigns bring their pictures',
    changes: ['Nothing changes in the game yet. Behind the scenes, a campaign brought into the creator can now bring its pictures with it.'],
  },
  {
    version: '0.75.7',
    date: '2026-12-21',
    title: 'Behind the scenes: richer campaigns from the creator',
    changes: ['Nothing changes in the game you play today. Campaigns made in the creator can now count your choices (“free at least five of the twelve”), come with up to eight keepsakes, and reward you for coming back next year.'],
  },
  {
    version: '0.75.6',
    date: '2026-12-21',
    title: 'Behind the scenes: new campaigns come from the creator',
    changes: ['Nothing changes in the game yet. Behind the scenes, the monthly campaigns from April on are written in the campaign creator, so they’re checked, play-tested and published there.'],
  },
  {
    version: '0.75.5',
    date: '2026-12-21',
    title: 'Events say when they start',
    changes: ['The Bookshop’s event banner now names the month: the Holiday event starts December 1 every year.'],
  },
  {
    version: '0.75.4',
    date: '2026-12-19',
    title: 'Midnight pages keep their seal',
    changes: ['Fixed: finishing a page in the first hour after midnight, on the day it unlocked, gave it the plain seal instead of the wax one. It now seals, and yesterday’s page still seals in that hour too.'],
  },
  {
    version: '0.75.3',
    date: '2026-12-19',
    title: 'You choose which copy to keep',
    changes: ['Fixed: signing in on a device, or opening the game on a device that hadn’t synced in a while, could replace a campaign with an older copy. Now, when a campaign differs on your device and in your account, the game shows you both (which page each is on and when it was saved) and asks which to keep.'],
  },
  {
    version: '0.75.2',
    date: '2026-12-19',
    title: 'Told when you’re signed out',
    changes: ['If your sign-in runs out on a device, the game now says so and offers to sign you back in, instead of carrying on quietly without saving to your account. Your campaigns wait on that device until you’re back.'],
  },
  {
    version: '0.75.1',
    date: '2026-12-19',
    title: 'Behind the scenes: clearer admin graphs',
    changes: ['Nothing changes in the game. Behind the scenes, our admin tools show a graph for each kind of number, and costs split by test and live game, with what a full month would cost at today’s rate.'],
  },
  {
    version: '0.74.4',
    date: '2026-12-19',
    title: 'Calmer syncing',
    changes: ['Fixed: when two of your devices disagreed about the date, they could keep re-saving your progress to your account every few seconds. They now agree after one sync.'],
  },
  {
    version: '0.74.3',
    date: '2026-12-17',
    title: 'A tidier desk',
    changes: ['On phones, the campaign tab no longer covers Journal, Notes and More.',
      'The Bookshop button stays readable when you hover over it during a monthly event, and every row of books in the Bookshop now stands on its shelf.',
      'The calendar’s year view and day panel show seals the same way as the month view: wax if a page was finished on its day, grey if caught up, gold for a gold day, and a hollow ring for a page waiting.',
      'The Shelf shows your earned achievements and the next few to aim for; the rest fold behind “more to find”, as in Keepsakes.',
      'Text boxes, links and headings look the same across the game and the campaign studio.'],
  },
  {
    version: '0.74.2',
    date: '2026-12-17',
    title: 'Tack explains seals',
    changes: ['The tutorial now covers Rank and wax seals. Tack explains XP, seals and the holiday pause on the last practice page, and new tips explain your first plain seal, your first wax seal and your first XP the moment they appear.'],
  },
  {
    version: '0.74.1',
    date: '2026-12-17',
    title: 'Seals on the calendar',
    changes: ['The calendar shows a seal for every finished page, one per campaign: in the campaign’s colour if you finished it on its day, grey if you caught it up later. The checkmarks are gone. Pages waiting to be played are now hollow rings, so they can’t be mistaken for seals.'],
  },
  {
    version: '0.74.0',
    date: '2026-12-17',
    title: 'Wax seals and Rank',
    changes: ['Your token now has a Rank. Every page you complete in any campaign earns XP, played on its day or caught up later, and every rank unlocks something: seal designs, rims, frames, a lantern token, stickers and a paper. Your heroes don’t change at all.',
      'Finish a page on its own day to press a wax seal in your campaign’s colour. Each sealed day in the last week raises your XP a little (up to 1.35x). Up to an hour after midnight still counts as the day before.',
      'Seal every campaign you’re playing on the same day for a gold seal and bonus XP. Pick its design in Keepsakes.',
      'The calendar shows your seals. Going away? Pause your seal run for up to two weeks in Settings, or pause one campaign; pages stay open and just show as behind.',
      'Make a share card from your token menu: your rank, this month’s seals and stickers you’ve earned, ready to share.',
      'Pages you played before today count too: they earn XP and show as faint seals on the calendar.',
      'Keepsakes are tidier: each list shows what you have and what’s within reach, and the rest folds into one “more to find” tile you can open and close.',
      'Ten new achievements for the long middle of a year: A month of pages, A hundred days, Two hundred days, Five hundred pages, A thousand pages, Ten chests, Half a year of chests, Fifty seals, First gold and Halfway along. None needs days in a row.',
      'Sealing a page is a moment now: a brass stamp presses your campaign’s initial into a big wax seal beside “Page complete”, with a knock, a squelch and a peel.',
      'The share card’s sticker tray shows each sticker as a picture; hover for its name.',
      'Copy link on the share card is greyed out for now: each card will get its own link soon.'],
  },
  {
    version: '0.73.6',
    date: '2026-12-17',
    title: 'One lamp over the table',
    changes: ['The page now has depth to match the 3D dice: each day page sits in a frame in its campaign’s colour (or the page edge you chose), the roll sits in a sunken tray, buttons press down, and all the shadows fall the same way as the dice’s.',
      'The calendar, books, campaign tab, stats, choices, top bar and notes have the same depth.',
      'The date stays at the top as you scroll; the campaign tabs scroll away with the page.'],
  },
  {
    version: '0.73.5',
    date: '2026-12-16',
    title: 'Room to roll',
    changes: ['The 3D dice now roll across the whole screen, and on tablets and phones they are smaller, so they have room to tumble.'],
  },
  {
    version: '0.73.4',
    date: '2026-12-16',
    title: 'Dice stay where they land',
    changes: ['The 3D dice now stay on the table after they land, so you can look at them, until you click, press a key or scroll.'],
  },
  {
    version: '0.73.3',
    date: '2026-12-16',
    title: 'Dice in your colours',
    changes: [
      'Every dice style you earn now has its own 3D dice: Brass-pin and Brass-button dice in brass, Acorn dice in wood, Sea-glass and Frost dice in glass, Candy-cane dice in red and white, Hologram dice in shifting colours, and more.',
      'The first roll is quicker: the dice get ready in the background while you read the page.',
    ],
  },
  {
    version: '0.73.2',
    date: '2026-12-16',
    title: '3D dice',
    changes: [
      'Rolls are thrown as real 3D dice: d4, d6, d8, d10, d12 and d20 (and a percentile pair for d100). They tumble across the page, bounce off each other and land showing your roll.',
      'Your dice style comes with them: dice earned in play are thrown in their own colours.',
      'The result appears as the dice land. They clack as they hit the table, and a natural 20 chimes only once it has landed.',
      'Prefer the flat die? Turn off “Throw dice in 3D” in Settings. With reduced motion on, rolls show at once.',
    ],
  },
  {
    version: '0.73.1',
    date: '2026-12-16',
    title: 'Slower dice',
    changes: ['Dice take twice as long to tumble and land, so every roll has a moment of suspense.'],
  },
  {
    version: '0.73.0',
    date: '2026-12-15',
    title: 'One header everywhere',
    changes: [
      'The game’s header comes with you into the Bookshop and the campaign studio: Day, Calendar and Shelf are always one click away.',
      'Customize is now called Keepsakes.',
      'In the Bookshop, books that aren’t open yet have a lock on the cover. Hover over one (or tab to it) to see how many days until it opens.',
      'Want to write campaigns? Signed in, choose “Want to be a creator?” in your menu to ask, with an optional note about what you’d write.',
    ],
  },
  {
    version: '0.72.0',
    date: '2026-12-15',
    title: 'Drafts on every device',
    changes: [
      'Campaign drafts in the creator keep up across your devices: edits save the moment you switch away, and a page you come back to shows what you saved on another device.',
      'Edits that never reached the server (closed or offline mid-save) are sent the next time you open the draft on that device. If the draft changed somewhere else meanwhile, you choose which version to keep.',
      'Opening a book on your Shelf on a smaller screen: the cover now lies open on screen beside the keepsakes instead of swinging out of view. On a phone, the title page opens the book instead.',
    ],
  },
  {
    version: '0.71.0',
    date: '2026-12-14',
    title: 'A lighter desk',
    changes: [
      'More room for the story: only the campaign tabs stay at the top as you read; the date scrolls away with the page.',
      'Quieter buttons: toolbar and arrow buttons lose their boxes, so the button that matters stands out.',
      'The calendar fits on one line at the top: arrows, the month, the layout switch (Month, Wall, Week, Year) and Today. The key moved under the grid.',
      'The Bookshop is a real shop now: campaigns stand as books on wooden shelves, and the one you pick comes forward. Beside the shelves, the counter shows what it is, what it earns, and how to start it: the start date, then your hero and Begin. On a phone the counter sits below, and a bar at the bottom leads to it.',
      'Opening a book on your Shelf: it grows out of the book you clicked and its cover swings open to the left. The inside of the cover is a title page, with who wrote and drew it; the keepsakes settle onto the facing page one by one.',
      'Open stories on your Shelf each have a button straight to that campaign’s current page: today’s, or the one to catch up on.',
      'Every campaign now credits its writer and artist (Nerdy Gerdy Games for all of ours), on its title page and in the Bookshop. Campaign writers set them in the creator.',
      'Calmer pages: choices are outlined on the page instead of sitting in tinted blocks, "Not done yet" is a plain note, and the Chronicle reads as a note under the page rather than another card.',
    ],
  },
  {
    version: '0.70.0',
    date: '2026-12-14',
    title: 'Behind the scenes',
    changes: ['Behind the scenes: new campaigns can be published, and old ones retired, straight from the campaign workshop. Nothing changes in the game.'],
  },
  {
    version: '0.69.0',
    date: '2026-12-14',
    title: 'Behind the scenes',
    changes: ['Behind the scenes: tools for the people who look after the campaign workshop. Nothing changes in the game.'],
  },
  {
    version: '0.68.0',
    date: '2026-12-14',
    title: 'The Bookshop',
    changes: [
      'New campaign is now the Bookshop: every campaign on shelves, with this season’s event first, then the campaigns, then what’s coming up.',
      'Each campaign is marked Free (or Owned, for one you have), and says which looks and keepsakes you earn by playing it. Those are only ever earned, never sold.',
      'Coming up shows the monthly events out of season, with the day each one opens.',
      'The Bookshop has its own address to share: calendar.nerdygerdy.net/store.',
    ],
  },
  {
    version: '0.67.1',
    date: '2026-12-14',
    title: 'Behind the scenes',
    changes: [
      'Behind the scenes: a fix to our admin tools.',
      'When you’re signed in, the game checks for changes from your other devices less often when you come back to it (every 10 minutes at most, instead of every 30 seconds). Your own changes are still saved as you play.',
    ],
  },
  {
    version: '0.67.0',
    date: '2026-12-14',
    title: 'A tidier workshop',
    changes: [
      'For campaign writers: your drafts are now in tables you can sort by any column, and admins can see whose each one is.',
      'An older campaign can be archived: it’s no longer offered to new players, but anyone already playing it, or who bought it, keeps it.',
    ],
  },
  {
    version: '0.66.0',
    date: '2026-12-14',
    title: 'Keys to the workshop',
    changes: ['For campaign writers: the creator now has three levels: Creator (your own campaigns), Live editor (also the game’s own campaigns) and Admin (everything). Nothing changes in the game.'],
  },
  {
    version: '0.65.0',
    date: '2026-12-14',
    title: 'The campaigns move house',
    changes: ['Behind the scenes: the campaigns are starting to move into our campaign editor, so they can be looked after there. Nothing changes in the game, and every saved run carries on as it is.'],
  },
  {
    version: '0.64.1',
    date: '2026-12-14',
    title: 'Behind the scenes',
    changes: ['Behind the scenes: a release check was adjusted. Nothing changes in the game.'],
  },
  {
    version: '0.64.0',
    date: '2026-12-14',
    title: 'Your account keeps it',
    changes: [
      'When you’re signed in, your account keeps your campaigns and carries them to every device you sign in on, so save codes (Export and Import) are no longer offered. Signed out, they work as before.',
    ],
  },
  {
    version: '0.63.0',
    date: '2026-12-14',
    title: 'One good blow',
    changes: [
      'A lone foe can now be beaten in any round, including the first. Under the Classic rules, a hit that would fell a lone foe early used to leave it Stunned on its last point of health.',
    ],
  },
  {
    version: '0.62.0',
    date: '2026-12-14',
    title: 'Room for three free',
    changes: [
      'Up to 3 free year-round campaigns can be on your desk at once. To start another, put one on the Bookshelf; you can take it down again later. Campaigns already on your desk stay where they are.',
      'Fixed: coming back to The Halcyon Debt after a long break could fail to load its later months.',
    ],
  },
  {
    version: '0.61.1',
    date: '2026-12-14',
    title: 'Behind the scenes',
    changes: ['Behind the scenes: updated build and test tools. Nothing changes in the game.'],
  },
  {
    version: '0.61.0',
    date: '2026-12-14',
    title: 'A softer landing',
    changes: [
      "If something goes badly wrong, the game now says so and offers a reload, instead of showing a blank page. Your campaigns are safe on your device either way.",
      'Behind the scenes: plans for the June to November campaigns, and an hourly check that the game is up.',
    ],
  },
  {
    version: '0.60.2',
    date: '2026-12-14',
    title: 'Plans for spring',
    changes: ['Behind the scenes: first plans for the April and May campaigns, and for hearing about errors sooner. Nothing changes in the game yet.'],
  },
  {
    version: '0.60.1',
    date: '2026-12-14',
    title: 'More searchable lists for creators',
    changes: ["For campaign creators: a fight's foes and the heroes a player can start with are picked from the same searchable list as abilities and tags."],
  },
  {
    version: '0.60.0',
    date: '2026-12-14',
    title: 'Tidier pages for campaign creators',
    changes: [
      'For campaign creators: abilities have a page of their own, and foes and goods are now separate pages.',
      "For campaign creators: a hero's abilities and a roll's tags are picked from a searchable list instead of ticked or typed. Type to filter, and press Enter or a comma to add a new tag.",
    ],
  },
  {
    version: '0.59.1',
    date: '2026-12-14',
    title: 'A new home',
    changes: [
      'GerdQuest Calendar now lives at calendar.nerdygerdy.net.',
      'Playing at the old address? It offers to take your campaigns along, straight from your browser. Signed in? Just sign in at the new address.',
    ],
  },
  {
    version: '0.59.0',
    date: '2026-12-13',
    title: 'Getting ready for a new home',
    changes: [
      'GerdQuest Calendar is getting its own address: calendar.nerdygerdy.net. Nothing changes yet.',
      'When it moves, this address will offer to take your campaigns along, straight from your browser.',
      'The privacy page explains the new address and how your campaigns travel.',
    ],
  },
  {
    version: '0.58.2',
    date: '2026-12-13',
    title: 'Tidier releases',
    changes: ['Behind the scenes: the steps that put the game and its server online now have clearer names. Nothing changes in the game.'],
  },
  {
    version: '0.58.1',
    date: '2026-12-13',
    title: 'Rights and AI art for creators',
    changes: [
      'For campaign creators: the confirmation before sending a campaign for review now reads "I have the rights to publish it. It uses no characters, art, names or stories from other games, books, films or shows, even renamed, without consent."',
      'For campaign creators: you also say whether any of its pictures were made with AI. Campaigns with AI-generated art may be published free, but won\'t be sold at this time. The creator terms say so too.',
    ],
  },
  {
    version: '0.58.0',
    date: '2026-12-13',
    title: 'Creators confirm their rights',
    changes: [
      'For campaign creators: before a campaign is sent for review, you confirm you own everything in it (its story, characters, names and pictures) or have the rights to publish it.',
    ],
  },
  {
    version: '0.57.1',
    date: '2026-12-13',
    title: 'Game rules updated on the server too',
    changes: [
      'When the game\'s campaign rules change, the server that checks campaign drafts and merges saves now updates with them.',
    ],
  },
  {
    version: '0.57.0',
    date: '2026-12-13',
    title: 'Pictures in their own shape',
    changes: [
      'A campaign page\'s picture now shows in a wide, square or tall frame, whichever suits it, instead of always a long strip that cut off much of tall pictures.',
      'For campaign creators: an uploaded picture starts in the frame that fits it best, and Picture → Framing lets you choose another shape.',
    ],
  },
  {
    version: '0.56.0',
    date: '2026-12-13',
    title: 'Pictures framed the way their creators chose',
    changes: [
      'A campaign page\'s picture now shows the part its creator picked, instead of always the middle.',
      'For campaign creators: the Days calendar has a tab for each month, with every day under its weekday and its picture behind the tile, and each picture can be framed (moved up, down, left or right) to choose what shows in the game.',
    ],
  },
  {
    version: '0.55.0',
    date: '2026-12-13',
    title: 'Testers for unpublished campaigns',
    changes: [
      'Campaign creators can share a campaign they are still writing with testers, by email. A tester signs in on the creator page and finds it under Shared with you, to read and play-test.',
      'The creator page\'s play-test is now the real game, in a phone, tablet or desktop sized frame, with a choice of which day it is. Nothing played there is kept.',
      'The creator page has a JSON editor that works on a phone: line numbers, colours, find and replace, formatting, and the brackets and quotes a phone keyboard hides. Anything to fix is listed right under it, with its line, and marked in the text.',
    ],
  },
  {
    version: '0.54.3',
    date: '2026-12-12',
    title: 'A way to the creator page',
    changes: ['Signed in with creator access? The menu under your token now has a Creator page link.'],
  },
  {
    version: '0.54.2',
    date: '2026-12-12',
    title: 'Why gear is locked',
    changes: ['When gear can\'t be changed, the hero sheet now says why and when it can: under classic rules (like the Ember Road), only on a rest day after resting, with the next rest day named.'],
  },
  {
    version: '0.54.1',
    date: '2026-12-12',
    title: 'Roll tags in the workshop',
    changes: [
      'Workshop rolls can have tags, like "lockpick", so a hero ability with the same tag adds its bonus to them.',
      'Tag boxes in the workshop no longer swallow the comma between tags.',
    ],
  },
  {
    version: '0.54.0',
    date: '2026-12-12',
    title: 'Write a campaign as a file',
    changes: [
      'The campaign workshop has a template: a campaign file with one day of each kind (story, fight, shop, map, explore, rest) to write over.',
      'Download a campaign as a file, or fill a draft from one you wrote elsewhere.',
    ],
  },
  {
    version: '0.53.2',
    date: '2026-12-12',
    title: 'Workshop fix',
    changes: [
      'In the campaign workshop, "Saturday and Sunday share one page" now stays on for a new campaign, before its days reach a weekend.',
      'Workshop heroes can have stats from −5 to +10, with a note on what the numbers mean.',
    ],
  },
  {
    version: '0.53.1',
    date: '2026-12-12',
    title: 'Behind the scenes',
    changes: ['Better tools for us to look after the campaign workshop. Nothing changes in the game.'],
  },
  {
    version: '0.53.0',
    date: '2026-12-12',
    title: 'Pick a place on the map',
    changes: ['A page can now be a map: choices show as pins on its picture, and you can pick where to go by clicking one. The buttons below still work as before.'],
  },
  {
    version: '0.52.1',
    date: '2026-12-12',
    title: 'Feedback switched on',
    changes: ['Feedback sent from inside the game now reaches us. Invited campaign writers can sign in to the workshop.'],
  },
  {
    version: '0.52.0',
    date: '2026-12-12',
    title: 'Faces for new heroes and foes',
    changes: ['Campaign writers can give their own heroes and foes a picture, shown on cards and in fights in place of the drawn figure.'],
  },
  {
    version: '0.51.0',
    date: '2026-12-12',
    title: 'A workshop for new campaigns',
    changes: [
      'A few invited writers can now build campaigns of their own: days, pictures, heroes, fights and achievements, with a play-test before anything reaches you.',
      'The privacy page and terms explain what this means, including the rules creators agree to.',
      'Deleting your account also deletes any campaign drafts you wrote.',
    ],
  },
  {
    version: '0.50.1',
    date: '2026-12-12',
    title: 'Behind the scenes',
    changes: ['Our test version of the game is connected to the new campaign workshop. Nothing changes in the game.'],
  },
  {
    version: '0.50.0',
    date: '2026-12-12',
    title: 'Getting ready for new campaigns',
    changes: ['Behind the scenes, campaigns can now bring their own pictures for each day and their own achievements, and we have started on a workshop for making new campaigns. Nothing changes in the campaigns you play today.'],
  },
  {
    version: '0.49.3',
    date: '2026-12-12',
    title: 'Reading your feedback',
    changes: ['Behind the scenes: we now have a simple way to read the feedback you send from the game. Nothing changes in the game.'],
  },
  {
    version: '0.49.2',
    date: '2026-12-12',
    title: 'Feedback, ready for testing',
    changes: ['The feedback form is connected on our test version of the game, so we can try it before it goes live.'],
  },
  {
    version: '0.49.1',
    date: '2026-12-12',
    title: 'Behind the scenes',
    changes: ['A fix to our server setup so the new feedback form can go live. Nothing changes in the game.'],
  },
  {
    version: '0.49.0',
    date: '2026-12-12',
    title: 'Rate your campaigns, and tell us what you think',
    changes: [
      'When you finish a campaign, its closing card asks you to rate it from 1 to 5 stars. You can change your mind until it goes on the shelf, and the book on your Bookshelf shows your rating.',
      'Settings has a new Feedback form, and for now a Feedback button in the top bar opens it too. Tell us about an idea, a problem or anything else, right from the game. You can include your email and say whether it’s OK to reach out; either way your feedback is never shared with anyone else.',
      'The privacy page now explains feedback emails, star ratings and signing in with Google.',
    ],
  },
  {
    version: '0.48.1',
    date: '2026-12-10',
    title: 'Page paper and “Last time” fixed',
    changes: [
      'Choosing a page paper in Customize now changes the day page. Before, the choice was saved but the page kept its plain ruled sheet.',
      'The “Last time” recap at the top of each page now shows in every campaign. Before, it only appeared after a fight or a choice with no roll.',
    ],
  },
  {
    version: '0.48.0',
    date: '2026-12-10',
    title: 'Behind the scenes: keeping costs in view',
    changes: ['Nothing changes in the game. Behind the scenes, we can now see what running GerdQuest costs, so it stays nearly free.'],
  },
  {
    version: '0.47.1',
    date: '2026-12-10',
    title: 'Link Google on the live site',
    changes: ['Settings → Account → Link Google is now on the live site too: join a Google sign-in and an email account, and keep every campaign from both.'],
  },
  {
    version: '0.47.0',
    date: '2026-12-10',
    title: 'Google sign-in, and one account for both',
    changes: [
      'When Google sign-in arrives, it opens the account that already uses your email address, with the same campaigns, instead of making a second account.',
      'Already have two accounts, one with Google and one with your email? Settings → Account → Link Google joins them. Every campaign from both is kept, and where both have the same run, the one you got further in stays. A joined desk can hold more campaigns than the usual limit.',
      'Signing out now really signs you out: the next sign-in asks which account to use.',
    ],
  },
  {
    version: '0.46.0',
    date: '2026-12-09',
    title: 'Your hero at the bottom on tablets',
    changes: [
      'On a tablet, your hero’s health, glint and combat numbers now sit in a bar at the bottom of the screen, like on a phone. Tap it to see the full hero sheet.',
    ],
  },
  {
    version: '0.45.0',
    date: '2026-12-09',
    title: 'March: The Bottled Wind',
    changes: [
      'A new March event, The Bottled Wind: a nervous giant has bottled every wind in the hills, and Tetherby can’t fly its kites. Find and uncork seven jars, one page a day from March 1 to 31, and fly the first kite of spring. It opens on March 1 and comes back every year.',
      'Four new heroes: a kite-maker, a seed-sower, a barge pilot and a weather-reader.',
      'Lucky Buttons: a luck token you can carry (up to three). Spend one to reroll a d20 after you see it.',
      'Earn by playing: five March keepsakes, Kite-paper, a Bunting edge, Brass-button dice, the Weathervane and Equinox rims, a Corked-jar emblem, and four new achievements.',
    ],
  },
  {
    version: '0.44.0',
    date: '2026-12-08',
    title: 'Clearer sync, and offline from the first visit',
    changes: [
      'When a sync stops, Settings now says what it was syncing (campaigns, calendar notes or progress), what went wrong (the connection, your sign-in, the save server or the game) and what to do.',
      'A campaign you start on your very first visit now opens offline too. Before, it could need a second visit first.',
    ],
  },
  {
    version: '0.43.0',
    date: '2026-12-08',
    title: 'Less in the way',
    changes: [
      'Pop-ups wait their turn: a new token or keepsake notice waits until the tutorial tip is closed and no roll is open, and on a wide screen it appears over the hero sheet, not the page.',
      'The tutorial tip no longer covers the line it explains, and it steps aside when you open Notes, the Journal, the token menu or a dialog.',
      'On the New campaign screen, choosing a campaign brings its details and Begin straight into view. The cards sit in balanced rows, each says its rules once, and there is one way back to the desk.',
      'The hero confirm says how long you play that hero: the prologue, the first week, the practice week or the whole run.',
      'Abilities say how often they can be used, for example "Once per rest · 1 left".',
      'Stats have the same names everywhere: Health, Attack, Defense and Damage.',
      'Export, Put it on the shelf and Delete are under a More menu above the page, with Delete marked in red.',
      'On a phone, a weekend page’s date is short ("Mar 14–15"), so the date bar stays one line.',
      'The calendar card on the front page shows today’s date.',
      'With reduced motion turned on in your device settings, nothing on the page moves: no falling snow, twinkling stars or sliding panels.',
      'A new Settings switch, Don’t count my play, stops this browser sending the anonymous daily counts.',
      'Fixed: sync stopped with “Sync hit a problem” for accounts whose saved progress came from an older version of the game. It syncs again, and your keepsakes and looks are kept.',
      'Signing out now takes your campaigns, calendar notes and progress off this device, so the next person starts with an empty desk. Everything is saved to the cloud first and comes back when you sign in. If it can’t be saved (no connection), you are asked before anything is lost.',
    ],
  },
  {
    version: '0.42.0',
    date: '2026-12-08',
    title: 'Links that say what the game is',
    changes: [
      'A shared link to the game now shows a proper card in Discord, Slack and messages: what GerdQuest Calendar is, with its picture.',
    ],
  },
  {
    version: '0.41.0',
    date: '2026-12-08',
    title: 'Straight to what happened',
    changes: [
      'After you press Accept result, the page moves to the result so you can read what happened, even on a phone.',
      'The same happens when a fight or ship battle ends: the page moves to who won.',
    ],
  },
  {
    version: '0.40.0',
    date: '2026-12-08',
    title: 'The roll is the story',
    changes: [
      'What happens after a roll now reads like the story: larger, in the same type as the page, with the number you rolled as a small label above it.',
      'Page complete is now a quiet note at the foot of the page, so it no longer outshines what just happened.',
    ],
  },
  {
    version: '0.39.0',
    date: '2026-12-08',
    title: 'A clearer view of who’s playing',
    changes: [
      'Behind the scenes: a new terminal dashboard for the game’s anonymous play counts (campaigns started and finished, pages played, heroes chosen), so it’s easier to see what players enjoy.',
    ],
  },
  {
    version: '0.38.0',
    date: '2026-12-07',
    title: 'Tidier hero cards',
    changes: [
      'Hero stats now show a proper minus sign everywhere, so a negative stat no longer reads “+-1” when choosing a hero.',
      'The hero picker now labels damage “Damage d6”, like the hero preview.',
      'Behind the scenes: shared building blocks for campaigns, scene art, saving and the save server, so future campaigns are quicker to make and fixes land everywhere at once.',
    ],
  },
  {
    version: '0.37.0',
    date: '2026-12-07',
    title: 'Checks for every campaign to come',
    changes: [
      'Behind the scenes: the game’s checks now test each kind of campaign (year-long, seasonal, chapters) rather than each story, so new campaigns are checked from the day they arrive.',
    ],
  },
  {
    version: '0.36.1',
    date: '2026-12-07',
    title: 'Steadier updates',
    changes: ['Behind the scenes: the checks that run before each update no longer depend on a slow download, so updates reach you more reliably.'],
  },
  {
    version: '0.36.0',
    date: '2026-12-07',
    title: 'Counting finished campaigns',
    changes: [
      'The anonymous counts now include a campaign finished: which campaign, when a run reaches the end of its last page. Nothing else is sent, and Do Not Track or Global Privacy Control still turns every count off.',
      'A campaign start is now counted only when the run actually goes on your desk.',
      'Fixed: finished pages were never being counted. They are now, still with only the campaign and the week of the page.',
    ],
  },
  {
    version: '0.35.0',
    date: '2026-12-06',
    title: 'Getting ready for new campaigns',
    changes: [
      'Behind the scenes: the game can now play campaigns that arrive a page at a time from the game server, each page on its own day. None are out yet.',
      'The privacy page explains what an account would keep for those campaigns.',
    ],
  },
  {
    version: '0.34.0',
    date: '2026-12-06',
    title: 'Ready for new kinds of campaigns',
    changes: [
      'If a campaign needs a newer version of GerdQuest Calendar than the one you have open, it now says so and asks you to reload, instead of showing an error.',
      'Behind the scenes: new campaigns can be checked before release, so updates never move a page you have already played.',
    ],
  },
  {
    version: '0.33.0',
    date: '2026-12-03',
    title: 'Face your foes',
    changes: [
      'Every enemy now has a picture: on its card in the fight, and standing in the scene facing your hero.',
      'Bosses stand tall at the front, with a Boss tag on their card. Up to three foes appear at once, and the defeated leave the scene.',
      'Enemy ships in ship battles now look like ships.',
    ],
  },
  {
    version: '0.32.0',
    date: '2026-12-03',
    title: 'Letters Before the Thaw, for February',
    changes: [
      'A new event for February: Letters Before the Thaw. The frost will seal Sallow Pass on the last night of the month, and you hold twelve letters. Deliver them, one page a day from February 1.',
      'Each letter is a small story. How many you deliver each week changes the ending. In leap years there is a secret 29th page.',
      'Four new heroes, five keepsakes, Envelope paper, a Frost-lace edge, Sealing-wax dice, two rims, a thaw-bell emblem and five achievements.',
      'The game loads faster: each campaign’s pictures now arrive with that campaign instead of all at once.',
    ],
  },
  {
    version: '0.31.0',
    date: '2026-12-02',
    title: 'Enemy health',
    changes: [
      'Enemies now have health, shown as a bar. Every hit that lands wears them down, even when it isn’t enough to finish them.',
      'Fights are tuned to be about as hard as before.',
    ],
  },
  {
    version: '0.30.0',
    date: '2026-12-02',
    title: 'Clear results',
    changes: [
      'When a fight or ship battle ends, a big Victory! or Defeated card shows what happened and your health.',
      'The lottery shows your roll and what you won or lost.',
    ],
  },
  {
    version: '0.29.0',
    date: '2026-12-02',
    title: 'Brass-pin dice',
    changes: [
      'Finish the tutorial, A Week at the Desk, to earn A practice week and a set of brass-pin dice.',
    ],
  },
  {
    version: '0.28.0',
    date: '2026-12-02',
    title: 'Open stories',
    changes: [
      'On the Shelf, Keepsakes is now Open stories: each campaign on your desk is a small book. Open one to see its keepsakes. Books on the Bookshelf show theirs too.',
    ],
  },
  {
    version: '0.27.1',
    date: '2026-12-02',
    title: 'Achievements for the campaigns you’re playing',
    changes: [
      'The Shelf now only lists a campaign’s own achievements while that campaign is on your desk. Achievements you’ve already earned always stay.',
    ],
  },
  {
    version: '0.27.0',
    date: '2026-12-02',
    title: 'A practice week',
    changes: [
      'New: A Week at the Desk, a short tutorial with one of every kind of page. It starts a week back, so you can play it all in one sitting. A fresh desk offers it, and it has its own spot at the top of New campaign.',
      'It ends with a Congratulations page that leads to choosing your first campaign. It never takes a desk space.',
      'New campaign now has a Back to desk button at the top.',
    ],
  },
  {
    version: '0.26.0',
    date: '2026-12-02',
    title: 'Browse your bookshelf',
    changes: [
      'The Bookshelf shows one book’s cover, the rest as spines with a % of how far each run got. Browse with the arrows.',
    ],
  },
  {
    version: '0.25.2',
    date: '2026-12-02',
    title: 'Tidier server updates',
    changes: [
      'Behind the scenes: the sync server only updates when its own code changes. Nothing changes in the game.',
    ],
  },
  {
    version: '0.25.1',
    date: '2026-12-01',
    title: 'Bonuses at a glance',
    changes: [
      'Options that need a roll now show what you add to the d20, for example “d20 + Intellect (+2) + Tidelore (+2)”: your trait, plus any abilities or gear that help with that kind of check.',
    ],
  },
  {
    version: '0.25.0',
    date: '2026-12-01',
    title: 'The Bookshelf, and achievements for the whole desk',
    changes: [
      'Finished campaigns now end with a “Your tale is done” card, and move to a Bookshelf on the Shelf a week later or when you press Put it on the shelf. Nothing is lost: open a book to read its journal.',
      'A monthly campaign you didn’t finish in time becomes a book that says so and says when it comes back. You can also put any campaign on the shelf and take it back down.',
      'The desk holds up to 5 year-round campaigns and 2 monthly ones. Books don’t count, and when a space is full, New campaign tells you what to shelve.',
      'Six new achievements for playing across campaigns: Wanderer, Well travelled, Far travelled, Every road, Many hands and Full circle. They unlock a Compass token, an Open-hand token, a Silver rim, a Star rim and Worn-map page paper. Pick them in Customize. Nothing is timed, and runs you delete still count.',
      'The game now also counts, anonymously, which heroes get chosen, so we can see which characters are popular and which need more love. Only the campaign and the hero’s id are counted. Do Not Track and Global Privacy Control still turn it off.',
    ],
  },
  {
    version: '0.24.4',
    date: '2026-12-01',
    title: 'Privacy page brought up to date',
    changes: [
      'The privacy page and terms now say accounts are here, rather than coming. Signing in with Google isn’t offered yet, and the privacy page says so.',
    ],
  },
  {
    version: '0.24.3',
    date: '2026-12-01',
    title: 'Anonymous play counts are on',
    changes: [
      'The game now counts, anonymously, how many people play each day and which campaigns they start, so we know what to make next. No name, id, cookie or note text is ever sent. Turn on Do Not Track or Global Privacy Control in your browser to send nothing at all.',
    ],
  },
  {
    version: '0.24.2',
    date: '2026-12-01',
    title: 'Faster server updates',
    changes: [
      'Behind the scenes: fixes to the sync server now go live sooner after they are made. Nothing changes in the game.',
    ],
  },
  {
    version: '0.24.1',
    date: '2026-12-01',
    title: 'A New campaign button for every month',
    changes: [
      'The New campaign button dresses up for whichever month’s event is open: midnight blue, gold stars and a bell in January, snow in December.',
    ],
  },
  {
    version: '0.24.0',
    date: '2026-12-01',
    title: 'The Stopped Year, for January',
    changes: [
      'A new event for January: The Stopped Year. At midnight the great clock of Tickwell struck thirteen, and the old year won’t leave. Carry the new year in, one page a day from January 1 to 31.',
      'Write three resolutions on the first page: be braver, be kinder, be wiser. Each is tested three times, with a harder choice that pays more. Skipping one is never a failure.',
      'Four new heroes: a chimney sweep, a clockwright, a wassailer and an almanac keeper.',
      'Earn five keepsakes, Almanac paper, a Midnight edge, Frost-silver dice, two rims and a bell emblem, plus four new achievements.',
      'It can be started from January 1 until February 7.',
    ],
  },
  {
    version: '0.23.0',
    date: '2026-12-01',
    title: 'A week’s grace for seasonal campaigns',
    changes: [
      'Seasonal campaigns now stay open for a week after their last page, so you can still start one if you find it a day or two late. You begin on the 1st and catch up on the pages you missed.',
      'Saving Santa can be started until January 1.',
    ],
  },
  {
    version: '0.22.0',
    date: '2026-11-30',
    title: 'Anonymous play counts',
    changes: [
      'We now count a few things anonymously, such as how many people open the game each day, which campaigns get started and how far people reach. Each is a plain number with no name, account, IP address or cookie attached.',
      'It runs on our own server, not an analytics company, and we never see your notes, hero or saves.',
      'Your browser’s Do Not Track or Global Privacy Control setting turns it off completely. The Privacy page lists exactly what is counted.',
    ],
  },
  {
    version: '0.21.0',
    date: '2026-11-30',
    title: 'Clearer messages when something is wrong',
    changes: [
      'Forms now tell you what’s wrong right next to the field, and how to fix it.',
      'Calendar entries over 500 characters, blank entries and times that don’t make sense are explained instead of being cut short or ignored.',
      'Campaign notes over the size limit stay in the box with a message, instead of being cut off.',
      'Importing a save that is damaged, empty, too big or from a newer version now says exactly what was wrong, including which file.',
      'If syncing or deleting your account can’t reach the server, you get a message and a Try again button, and what you typed stays put.',
    ],
  },
  {
    version: '0.20.0',
    date: '2026-11-30',
    title: 'A thank-you when you sign in',
    changes: [
      'The first time you sign in on a device, the game now tells you what happened: how many campaigns are backed up, how many came over from your other devices, and that your desk will match everywhere you sign in.',
      'It shows once per sign-in. Pick “Back to your desk”, or start a campaign if your desk is empty.',
      'If the first backup can’t finish right away, the game says so and keeps trying on its own.',
    ],
  },
  {
    version: '0.18.1',
    date: '2026-11-30',
    title: 'Steadier syncing on phones',
    changes: [
      'Sync now tries again on its own when a phone drops the connection for a moment, which often happens right after the screen wakes.',
      'Sync only says you’re offline when it really couldn’t reach the save server, and it always shows when you last synced.',
      'When your connection comes back, sync catches up by itself.',
    ],
  },
  {
    version: '0.18.0',
    date: '2026-11-30',
    title: 'Sign in, and looks for every campaign',
    changes: [
      'Sign in from the menu under your token to back up your desk and keep it the same on every device. Accounts are optional: without one, everything stays in this browser as before.',
      'Page paper, page edges and dice are now earned once and used in every campaign, like your token and border. Pick them in Customize; “Campaign’s own” keeps each campaign’s usual look.',
      'A page edge now frames the whole page and its campaign tab.',
      'Candy-cane dice show their red instead of black.',
      'You can delete your account any time from Settings, under Account.',
    ],
  },
  {
    version: '0.17.0',
    date: '2026-11-30',
    title: 'Your token is your menu',
    changes: [
      'Tap your token in the top corner for one small menu: Customize, Settings and What’s new.',
      'Customize holds everything about how your desk looks: your token and border, light or dark, and each campaign’s looks.',
      'What’s new has its own window and shows the version you’re playing.',
      'On phones, your hero sits in a bar at the bottom of the screen, with health in the ring around their token. Tap it for the full sheet.',
      'A weekend page always shows as Saturday – Sunday, even when you open it on a Sunday.',
      'On small phones, the Day, Calendar and Shelf labels no longer overlap. Dice sounds moved into Settings there.',
      'If next month’s pages can’t be downloaded, the game says why and offers to try again.',
      'Notes now show how much room is left as they near their limit.',
      'The privacy policy and terms describe the optional accounts and cloud saves that are on the way. Playing without an account stays the same.',
    ],
  },
  {
    version: '0.16.0',
    date: '2026-11-29',
    title: 'Play offline',
    changes: [
      'After your first visit, the game opens and plays without a connection, including the campaigns already on your desk.',
      'When a new version is out, a small notice at the top offers to reload now or later. Your saves are never touched.',
      'Campaigns open faster: the game now downloads only the months you have reached, and the next month shortly before it unlocks.',
      'The privacy page explains the offline copy of the game\'s files that your browser keeps.',
    ],
  },
  {
    version: '0.15.0',
    date: '2026-11-28',
    title: 'Saving Santa, and stories that flow',
    changes: [
      'New holiday event, Saving Santa: a 25-door advent campaign you can start only in December, and again every December. Each door opens on its day, from December 1 to Christmas morning.',
      'Saving Santa has its own holiday keepsakes, looks, avatar borders and achievements, including one for playing it in more than one year.',
      'In December, the New campaign button sparkles until you start the event, and the New campaign screen shows it at the top.',
      'Every page in every campaign now opens with a line carrying on from the page before, and it changes depending on whether you won or lost the last fight.',
      'A short "Last time" line at the top of each page reminds you how the previous one ended.',
      'Runs already in progress get the right opening lines too.',
      'There\'s now a contact email address in the site footer and on the privacy and terms pages.',
    ],
  },
  {
    version: '0.14.0',
    date: '2026-11-27',
    title: 'Quicker on phones, fairer fights',
    changes: [
      'The game opens faster, especially on phones: fonts now come from this site, and rarely used screens load only when you open them.',
      'The Halcyon Debt\'s market now marks amounts with "c" for credits (like "10c") instead of "g".',
      'The Verdant Accord heroes are closer in toughness: the sturdiest two are a little softer, and the most fragile have more health or Defense.',
      'The Starwake\'s December bosses hit a little less hard, so the last month is a climax instead of a wall.',
      'Item tips can be opened from the keyboard, and pop-up windows behave the same with keyboard and mouse.',
    ],
  },
  {
    version: '0.13.1',
    date: '2026-11-25',
    title: 'A way home on phones',
    changes: [
      'On phones, a small house button at the top left takes you back to the start page.',
    ],
  },
  {
    version: '0.13.0',
    date: '2026-11-25',
    title: 'Verdant Accord reaches October',
    changes: [
      'Verdant Accord Chapter 9, Blight on the Fernfields: rot and Thornwake war-bands across the farmland, and a poisoned Wellspring to cleanse.',
      'Verdant Accord Chapter 10, Up the Rootwater: a river journey toward lost Loamhallow, the White Hart to cure, and a fork outpost to hold. Heroes reach level 8.',
      'Picking a hero now asks you to confirm first, so a misclick can\'t lock in the wrong character.',
      'With many campaigns on your desk, the tabs wrap onto extra rows. On phones they scroll sideways, with arrows when more tabs are off screen.',
      'Reward pop-ups use sentence case instead of capital letters.',
    ],
  },
  {
    version: '0.12.1',
    date: '2026-11-25',
    title: 'Home is one click away',
    changes: ['Click the GerdQuest Calendar title at the top of your desk to go back to the start page.'],
  },
  {
    version: '0.12.0',
    date: '2026-11-24',
    title: 'Shorter save codes',
    changes: [
      'Save codes are much shorter: a full year of play is now about 7,000 to 10,000 characters instead of about 28,000.',
      'Your saves upgrade themselves the first time they load. Nothing changes in your Journal.',
      'Codes carry your most recent 50 Chronicle entries; the full Chronicle stays on this device.',
      'Old codes and export files still import. New codes start with GQC2 and need this version or newer.',
    ],
  },
  {
    version: '0.11.0',
    date: '2026-11-24',
    title: 'Save codes',
    changes: [
      'Export now gives you a save code: one line of text you can copy and paste somewhere safe, instead of a file. Use Copy code, or Save as text file for a very long one.',
      'Import has a box to paste a save code into. You can also choose a code file, and your older .json export files still work.',
      'A fresh campaign makes a code of about 1,000 characters; a full year of play is about 30,000.',
    ],
  },
  {
    version: '0.10.0',
    date: '2026-11-24',
    title: 'A new name: GerdQuest Calendar',
    changes: [
      'Questender is now called GerdQuest Calendar, with a new web address. Your saves, rewards and tokens come with you automatically.',
      'Old bookmarks to the previous address may stop working: update them to the new one.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-11-24',
    title: 'Rewards for showing up',
    changes: [
      'The Verdant Accord continues: chapters 5 to 8, from a burning city to a sea voyage, a forbidden island and a sacred peak.',
      'A new Shelf: each campaign gives its own keepsakes and looks (page edges, paper, dice) for the days you play it. Catch-up days count, and missing a day never takes anything away.',
      'Your token: earn a portrait token for every hero you play and themed borders from each campaign. Pick yours from the top right.',
      'Come back after a few days away and your hero starts well rested.',
      'Play on five days in a week to open the week’s chest.',
      'Nineteen achievements to find.',
      'Nothing here is for sale: every reward is earned by playing.',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-11-24',
    title: 'Two new journeys and a front door',
    changes: [
      'New campaign: The Verdant Accord, a legacy campaign told in chapters, where what happens in one chapter opens or closes choices in the next.',
      'The Starwake now runs all year, with October, November and a finale on the longest night.',
      'GerdQuest Calendar has a home page that explains the game. If you already play, you go straight to your desk.',
      'Privacy and terms pages, in plain language. Short version: your progress stays on your device.',
      'Fairer heroes: the most fragile heroes in Brightwatch, Ember Road and Halcyon are tougher now, and the finales are a real fight.',
      'Brightwatch’s late markets have new upgrades worth saving for.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-11-24',
    title: 'Play at your own pace',
    changes: [
      'The › arrow now moves on as soon as the campaign you’re playing is done for the day. Other campaigns wait for you and show how many pages behind they are.',
      'Faster start: each campaign now downloads only when you open it.',
      'Your progress is safer: the game asks your browser to keep it, Settings shows whether it will, and a gentle reminder suggests an Export all backup now and then.',
      'Add GerdQuest Calendar to your home screen: it now has its own icon.',
      'Fights are fairer: enemies across all four campaigns were rebalanced after thousands of simulated playthroughs, especially early on.',
      'Followers now strengthen a skill your hero already has (+1) instead of doing nothing.',
      'Halcyon’s abilities now spend Surge and Charges, refilled when you rest.',
      'Easier-to-read text in the light theme.',
    ],
  },
  {
    version: '0.6.1',
    date: '2026-11-23',
    title: 'One click per weekend',
    changes: [
      'Weekend pages are one stop in Day view: the › arrow now goes straight from Saturday to Monday, and ‹ comes back to Saturday.',
      'The date at the top shows the whole weekend (Sat – Sun) while you’re on a weekend page.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-11-23',
    title: 'Character portraits',
    changes: [
      'Every hero and boss now has a portrait, drawn in the same style as the page scenes.',
      'See your hero on the hero cards, in the preview, and at the top of your hero sheet.',
      'Your hero now stands in each page’s scene, and bosses face you across it when it’s time to fight.',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-11-23',
    title: 'Settings and a tidier header',
    changes: [
      'A new ⚙ Settings menu holds Import, Export all, and the choice of light, dark or system appearance.',
      'Light mode! Pick it in Settings, or let GerdQuest Calendar follow your device.',
      'This “What’s new” list now lives in Settings, so you can see what changed since you last played.',
      'The calendar’s Month, Wall, Week and Year buttons moved up into the header, next to Day and Calendar.',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-11-23',
    title: 'New campaign: The Starwake',
    changes: [
      'The Starwake: the star that held the night sky in place has fallen into the sea. Sail the Saltreach for its shards before a corsair-prince cages it.',
      'Nine months of pages, from a drowned observatory to the edge of the world, with six new heroes to choose from.',
      'New sea backgrounds: salt flats, floating isles, a mirror marsh, the deep, a clockwork island and more.',
      'Months 10–13 are still to come. Month 9 ends on a cliffhanger.',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-11-23',
    title: 'Calendar, notes and dice sounds',
    changes: [
      'A Calendar view shows every campaign’s pages by Month, Wall, Week or Year. Pages you haven’t reached stay sealed.',
      'Write your own entries on any date, and see holidays and moon phases.',
      'Each campaign has a Notes page for your own thoughts. Notes travel with exports.',
      'Preview a hero’s abilities and level-ups before you choose them.',
      'Hover or tap an item to see what it does.',
      'Dice sounds, with a mute button in the header.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-11-22',
    title: 'Many campaigns at once',
    changes: [
      'Run several campaigns side by side on one desk, each on its own tab.',
      'Pages unlock on real dates. A new campaign starts about a week back, so you get a few warm-up pages.',
      'New campaign: The Ember Road, with followers you can hire and point pools for spells and chi.',
      'New campaign: The Halcyon Debt, with your own ship, crew and dogfights.',
      'Export all saves every campaign into one file you can import on another device.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-11-22',
    title: 'First voyage',
    changes: [
      'GerdQuest Calendar begins: a solo adventure played one page a day.',
      'The Lamp at Brightwatch: six trial heroes, then a year-long hunt for the Sevenfold Peal.',
      'Choices, d20 checks, fights, shops and level-ups, saved in your browser.',
    ],
  },
]
