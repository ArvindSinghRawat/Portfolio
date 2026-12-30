---
title: How to write a post
description: A sample to copy, with a picture, code and a quotation.
date: 2026-12-30
# technical or personal
kind: personal
# Drafts are never published. Remove this line to publish.
draft: true
---

Copy this folder, give the copy a new name in lowercase letters and hyphens, and write in its `index.md`. The folder's name becomes the address of the post.

## Pictures

Put a picture in the same folder and name it in the text. The words in square brackets describe it for people who cannot see it.

![Blocks moving along a belt into a building, beside two round databases](./drawing.png)

Use JPEG or PNG. The site makes smaller copies for phones and removes hidden details such as the location, but the original stays public on GitHub. Turn location off before you upload a photo.

## Words and code

Make words **bold**, add a [link](https://www.markdownguide.org/basic-syntax/), or write a list:

- one point
- another point

```java
record Post(String title, String kind) {}
```

> A line that starts with this sign becomes a large quotation.
