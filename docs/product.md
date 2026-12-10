# Why review a rate change?

A checkout team sees conversion drop. Before changing checkout, the analyst wants to know how often people in each channel bought something and which channels sent the visits.

GrowthBook describes a related problem in its experiment software. One version converted better on both days in its example but looked worse when the days were combined. GrowthBook uses weights to adjust for changes in traffic. Rate Review borrows the idea of holding the traffic mix fixed. It applies that idea to two periods of business data. [GrowthBook example](https://www.growthbook.io/blog/introducing-multi-armed-bandits-in-growthbook)

In a Hex customer interview, Ramp's analytics engineering manager describes copying short findings into Slack for product managers and leadership. **Copy summary** produces a short account of the chosen periods with the rates and the fixed-mix estimate. **Download report** includes the counts for a colleague who wants to check the result. [Ramp interview at Hex](https://hex.tech/blog/how-data-teams-are-using-ai-ramp/)

## Why this project

A grouped export already has the two counts. Rate Review shows whether the overall rate moved because the mix of groups changed or because rates changed within groups, and it saves a file a colleague can check.

## How to test demand

The public examples document the math problem and a way to share the answer. They do not tell us how often analysts need this tool. Give analysts two exports, one where the mix changed and one where rates fell within groups. Have half start with a spreadsheet and half with Rate Review. Time each correct review. Ask a second analyst to reproduce the answer from the report. Ask the analysts for a recent review where they would have used it.

This independent project was built with AI assistance and uses synthetic checkout data. We have not measured time saved by customers.
