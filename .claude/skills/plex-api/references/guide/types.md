## Types

Many elements throughout the API have a `type` attribute. These types are meant to give helpful information, such as whether something is a movie library or a TV show library.  Some API elements rely on a type number so both are provided below

### List of Metadata Types

| Type Name | Type Number |
| -- | -- |
| `movie` | 1 |
| `show` | 2 |
| `season` | 3 |
| `episode` | 4 |
| `trailer` | 5 |
| `person` | 7 |
| `artist` | 8 |
| `album` | 9 |
| `track` | 10 |
| `clip` | 12 |
| `photo` | 13 |
| `photoalbum` | 14 |
| `playlist` | 15 |
| `playlistfolder` | 16 |
| `collection` | 18 |

When an element has both `type` and `key` attributes, the type describes what will be returned when fetching that key. Some types will return a list of other elements. That list may have a `Meta` element describing the specific types within the list. Consider the following examples:

```json
[
  {
    "key": "/foo",
    "type": "movie",
    "title": "A Movie"
  },
  {
    "key": "/bar",
    "type": "collection",
    "title": "My Favorite Movies"
  },
  {
    "key": "/baz",
    "type": "show",
    "title": "A Show"
  }
]
```

In each case, the `type` describes what will be returned when fetching the key. One exception is the `/children` key for parents like shows and seasons. It will return a list of children even though the `type` describes the parent.

Some elements may also include an optional `subtype` attribute. The subtype is meant to be a refinement of the type, not a completely different type. One test is trying to explain the type in natural language. `type="clip" subtype="news"` passes the test that "This is a clip, a news clip specifically." Another test is considering the client UI. A client should be functional if it ignores the subtype, and optimized if it respects it. If `type="track" subtype="podcast"`, a client can successfully play the podcast in an audio player based purely on the type, but it may tweak the display or which advanced playback controls are visible based on the subtype.

### List of Metadata Subtypes

- `podcast`
- `webshow`
- `news`
- `photo`

#### Collection Subtypes

- `movie`
- `show`
- `artist`
- `album`

#### Extras Subtypes

- `trailer`
- `deletedScene`
- `interview`
- `musicVideo`
- `behindTheScenes`
- `sceneOrSample`
- `liveMusicVideo`
- `lyricMusicVideo`
- `concert`
- `featurette`
- `short`
- `other`
