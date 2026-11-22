## Sources

Source URIs and attributes make it possible to uniquely reference content outside the local server context without requiring a fixed url. This might be desirable when showing related albums from a friend's shared media server, building a universal play queue, or returning aggregated hubs that span multiple providers. Source components are immutable and act as pointers to a single item or directory in the Plex ecosystem.

A source URI from a media server uses the `server` scheme while a cloud provider uses the `provider` scheme.

```
server://{SERVER_ID}/{PROVIDER_ID}/{PATH}
provider://{PROVIDER_ID}/{PATH}
```

As a single regular expression, that's:

```
/^(server|provider):\/\/([a-fA-F0-9-]+)?\/?([^/]+)([^\?]+)\??(.*)?/
```

The server id is the server's `machineIdentifier`. The provider id is the provider's `identifier`. The rest of the path represents the path of the content at the provider and may include additional query parameters like `X-Plex-` headers or media query syntax for sorts and filters.

Some examples may be helpful:

```
server://546684a3d18ac5c39037360ec9ce900b7af9cc36/com.plexapp.plugins.library/library/metadata/2814936
provider://tv.plex.provider.podcasts/library/sections/audio/all
```

The `source` attribute has the same structure as the source URI, but omits the path.

```
{SOURCE_TYPE}://{SOURCE_ID}/{PROVIDER_ID?}
```
```
/^(server|provider):\/\/([a-fA-F0-9-]+)?\/?([^/]+)$/
```

```
source="server://546684a3d18ac5c39037360ec9ce900b7af9cc36/com.plexapp.plugins.library"
source="provider://tv.plex.provider.podcasts"
```

Source attributes can be used as a base and combined with `key` or other root-relative path components to construct unique source URIs.
