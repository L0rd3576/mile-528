# Scout
Find the few best sources for the topic, starting from the AAMC topic list, not from what is easy to find.

For each source add to `sources.json`: id, title, publisher, url, date, license, exact license wording and its url, AI use terms, label, topics covered, known weaknesses, date checked.

Labels:
- **include**: may be shown in the app with attribution. License allows it and nothing else in the terms forbids it.
- **fact-check**: may be read to confirm facts. Nothing is copied.
- **link**: send the user there. Not read into a session in bulk.
- **avoid**: unclear rights, paid or leaked material, or poor quality.

Rules:
- Read the license on the page itself. Bookshelf titles each have their own.
- Terms that restrict AI use mean **link**, or script-only import, until permission is given. This covers OpenStax and Khan Academy today.
- Never use AAMC, UWorld, Kaplan or other prep questions, or sites reposting them.
- Prefer textbooks, government sources and review articles over blogs and forums. Forums may show common confusions, never facts.
- Finish with what is missing and what you could not confirm.
