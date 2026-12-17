module Focus.Chords exposing (Cursor, Phrase, Plan, advance, begin, plan, restart)

import Focus.Note as Note exposing (Note)
import Random exposing (Generator, Seed)


type Cursor
    = Cursor (Maybe Chord) Seed


type Chord
    = DMinor
    | BFlat
    | CMajor
    | AMinor


type alias Phrase =
    { notes : List Note, interval : Float }


type alias Plan =
    { live : Phrase, loop : Phrase }


begin : Seed -> Cursor
begin seed =
    Cursor Nothing seed


restart : Cursor -> Cursor
restart (Cursor _ seed) =
    begin seed


plan : Float -> Cursor -> Plan
plan variation cursor =
    let
        ( live, next ) =
            compose variation cursor
    in
    { live = live
    , loop = backgroundLoop variation live next
    }


advance : Float -> Cursor -> Cursor
advance variation cursor =
    compose variation cursor |> Tuple.second


compose : Float -> Cursor -> ( Phrase, Cursor )
compose variation (Cursor previous seed) =
    let
        ( chord, nextSeed ) =
            Random.step (chooseChord variation previous) seed

        ( phrase, finalSeed ) =
            Random.step (playChord variation chord) nextSeed
    in
    ( phrase, Cursor (Just chord) finalSeed )


chooseChord : Float -> Maybe Chord -> Generator Chord
chooseChord variation previous =
    case previous of
        Nothing ->
            Random.constant DMinor

        Just chord ->
            Random.map2
                (\change skip ->
                    if change >= 2 * variation then
                        chord

                    else if skip < 0.4 * variation then
                        nextChord (nextChord chord)

                    else
                        nextChord chord
                )
                (Random.float 0 1)
                (Random.float 0 1)


nextChord : Chord -> Chord
nextChord chord =
    case chord of
        DMinor ->
            BFlat

        BFlat ->
            CMajor

        CMajor ->
            AMinor

        AMinor ->
            DMinor


playChord : Float -> Chord -> Generator Phrase
playChord variation chord =
    case chord of
        DMinor ->
            arpeggio variation 50 57 [ 60, 64, 65 ]

        BFlat ->
            arpeggio variation 46 53 [ 57, 60, 62 ]

        CMajor ->
            arpeggio variation 48 55 [ 60, 64, 67 ]

        AMinor ->
            arpeggio variation 45 52 [ 55, 60, 62 ]


arpeggio : Float -> Int -> Int -> List Int -> Generator Phrase
arpeggio variation bass first rest =
    let
        extraSeconds =
            2 - 4 * variation

        pitches =
            bass :: first :: rest
    in
    Random.map3
        (\durations accents interval ->
            { notes = Note.harmony pitches durations ++ accents
            , interval = interval + extraSeconds
            }
        )
        (Random.list (List.length pitches) (Random.float (12 + extraSeconds) (17 + extraSeconds)))
        (Note.accents variation (Random.uniform first rest))
        (Random.float 8 11)


backgroundLoop : Float -> Phrase -> Cursor -> Phrase
backgroundLoop variation first cursor =
    let
        spacing =
            11.5 - 4 * variation

        ( second, thirdCursor ) =
            compose variation cursor

        ( third, fourthCursor ) =
            compose variation thirdCursor

        ( fourth, _ ) =
            compose variation fourthCursor

        phrases =
            [ first, second, third, fourth ]
    in
    { notes = List.indexedMap (delayPhrase spacing) phrases |> List.concat
    , interval = spacing * toFloat (List.length phrases)
    }


delayPhrase : Float -> Int -> Phrase -> List Note
delayPhrase spacing index phrase =
    List.map (Note.delay (toFloat index * spacing)) phrase.notes
