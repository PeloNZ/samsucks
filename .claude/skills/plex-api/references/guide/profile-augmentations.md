## Profile Augmentations

Contents:
  - add-direct-play-profile
    - add-direct-play-profile example
  - add-limitation
    - add-limitation examples
  - add-transcode-target-codec
    - add-transcode-target-codec example
  - append-transcode-target-codec
  - add-transcode-target
    - add-transcode-target examples
  - add-settings

The universal transcode endpoint supports the following header or query string parameter: ```X-Plex-Client-Profile-Extra```.

The value of this parameter is url-encoded.  When url-decoded, it consists of a string expressed in the following (poor man's) BNF grammar:

```
<ProfileExtension> ::= <Directive> "+" <Directive>*
<Directive> :: = <Verb> <Arguments>
<Verb> ::= "add-direct-play-profile" | "add-limitation" | "add-transcode-target-codec" | "append-transcode-target-codec" | "add-transcode-target" | "add-settings"
<Arguments> ::= "(" (<Name> "=" <Value>) "&")*
<Name> ::= <Text>
<Value> ::= <Text>
```

### add-direct-play-profile
This directive augments the set of Direct Play profiles in the client profile. The following parameters are required:

- `type` = "videoProfile" | "musicProfile" | "photoProfile" | "subtitleProfile"
- `container` = * or a comma-separated list of containers
- `videoCodec` = * or a comma-separated list of video codecs
- `audioCodec` = * or a comma-separated list of audio codecs
- `subtitleCodec` = * or a comma-separated list of subtitle formats

`*` means to use all existing matching values in the profile. At least one of the `videoCodec`, `audioCodec` and `subtitleCodec` parameters must not be `*`.

#### add-direct-play-profile example
To add `ac3` as a video audio codec for mp4 and mov containers:

```
add-direct-play-profile(type=videoProfile&container=mp4,mov&videoCodec=*&audioCodec=ac3&subtitleCodec=*)
```

### add-limitation
This directive adds a scoped limitation to the profile. The following parameters are required:

- `scope` = "videoContainer" | "musicContainer" | "photoContainer" | "videoCodec" | "videoAudioCodec" | "musicCodec" | "subtitleCodec" | "transcodeTarget"
- `scopeName` = the name of the relevant container or codec
- `type` = "match" | "notMatch" | "upperBound" | "lowerBound"
- `name` = the name of the limitation

The following parameters are optional:
- `isRequired` = true|false (default is false)
- `allStreams` = true|false (default is false)
- `replace` = true|false (default is false)

If the `replace` parameter is true, the limitation will replace any similarly scoped limitations (i.e. identical `scope` and `scopeName`. If false, the new limitation will simply add itself to the list of limitations.

Exactly one of the following three parameters is required:
- `value` = the value of the limitation
- `substring` = the substring of the limitation
- `regex` = the regex of the limitation

The `transcodeTarget` scope exists to attach a limitation to a transcode target.  This allows clients to  tell the MDE to select a specific transcode target for a context/protocol pair, based on specific information about the media itself.  When multiple transcode targets match, the first one in the profile will be selected.

#### add-limitation examples
To add a limitation on ac3 audio tracks in video media specifying a maximum of 6 channels:
```
add-limitation(scope=videoAudioCodec&scopeName=ac3&type=upperBound&name=audio.channels&value=6)
```

To add a limitation on ac3 audio tracks in video media specifying a maximum bitrate:
```
add-limitation(scope=videoAudioCodec&scopeName=ac3&type=upperBound&name=audio.bitrate&value=160)
```

To add a limitation on h264 video specifying a maximum level:
```
add-limitation(scope=videoCodec&scopeName=h264&type=upperBound&name=video.level&value=40&isRequired=true)
```

To add a limitation to a transcode target:
```
add-limitation(scope=transcodeTarget&scopeName=MyTranscodeProfile&type=upperBound&name=audio.channels&value=2)
```

### add-transcode-target-codec
This directive adds additional codecs to the beginning of the audioCodec and/or subtitleCodec lists for the specified transcode target. The following parameters are required:

- `type` = "videoProfile" | "musicProfile" | "photoProfile" | "subtitleProfile"

Either `id` or `context` and `protocol` are required:

- `id` = a transcode target identifier
- `context` = a transcode context ("streaming" | "static")
- `protocol` = a protocol ("hls" | "http" | "slss" ... )

At least one of the following parameters are also required:

- `videoCodec` = a comma-separated list of videoCodecs, which are added to the set of video codecs on the target.
- `audioCodec` = a comma-separated list of audioCodecs, which are added to the set of audio codecs on the target.
- `subtitleCodec` = a comma-separated list of audioCodecs, which are added to the set of subtitle codecs on the target.

#### add-transcode-target-codec example
To add `ac3` as an additional transcode target option to a HTTP Live Streaming target:

```
add-transcode-target-codec(type=videoProfile&context=streaming&protocol=hls&audioCodec=ac3)
```

### append-transcode-target-codec
This directive appends additional codecs to the end of the audioCodec and/or subtitleCodec lists for the specified transcode target.  The parameters are the same as for `add-transcode-target-codec`.

```
append-transcode-target-codec(type=videoProfile&context=streaming&protocol=hls&audioCodec=dca)
```

### add-transcode-target
This directive adds a new transcode target.  If a transcode target matching the type/context/profile already exists in the profile, then this directive is ignored.  The following parameters are required:

- `type` = "videoProfile" | "musicProfile" | "photoProfile" | "subtitleProfile"
- `context` = a transcode context ("streaming" | "static")
- `protocol` = a protocol ("hls" | "http" | "slss" ... )
- `container` = a container

The following parameters are optional:

- `id` = a transcode target identifier
- `replace` = true|false (default is false)

If the `replace` parameter is true, the transcode target will replace any similarly scoped transcode target (i.e. identical `type`, `context` and `protocol`. If false, the augmentation will fail if there is an existing transcode target.

The following parameters are required, depending on the type:

- `videoCodec` = a video codec (required for video) or a comma-separated list of video codecs
- `audioCodec` = an audio codec (required for music and video) or a comma-separated list of audio codecs
- `subtitleCodec` = an subtitle codec (required for subtitles and optional for video) or a comma-separated list of subtitle codecs

#### add-transcode-target examples

```
add-transcode-target(type=videoProfile&context=streaming&protocol=http&container=mkv&videoCodec=h264&audioCodec=aac,ac3&subtitleCodec=srt)
```

```
add-transcode-target(type=musicProfile&context=streaming&protocol=http&container=flac&audioCodec=flac)
```

```
add-transcode-target(type=subtitleProfile&context=all&protocol=http&container=webvtt&subtitleCodec=webvtt)
```

### add-settings
This directive overrides global settings for the profile.  The parameters are name/value pairs matching existing client profile settings.

```
add-settings(DirectPlayStreamSelection=false&RandomAccessDataModel=limited)
```
