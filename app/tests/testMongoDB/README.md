
# Query MongDB items
Search for entries from a specific data by going clicking on the database collection e.g. user_messages
and enter the following code (adapt the date):

````
{
    "timestamp": {
        "$gte": ISODate("2025-01-10T00:00:00Z"),
        "$lte": ISODate("2025-01-10T23:59:59Z")
    }
}
````





