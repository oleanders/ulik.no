module Focus.Note exposing (Note, Voice(..), accents, delay, frequency, harmony)

import Random exposing (Generator)


type Voice
    = Harmony
    | Accent


type alias Note =
    { voice : Voice
    , frequency : Float
    , start : Float
    , duration : Float
    , volume : Float
    , pan : Float
    }


frequency : Int -> Float
frequency midi =
    440 * 2 ^ (toFloat (midi - 69) / 12)


delay : Float -> Note -> Note
delay seconds note =
    { note | start = note.start + seconds }


harmony : List Int -> List Float -> List Note
harmony pitches durations =
    List.map2 Tuple.pair pitches durations
        |> List.indexedMap sustainedNote


sustainedNote : Int -> ( Int, Float ) -> Note
sustainedNote index ( midi, duration ) =
    { voice = Harmony
    , frequency = frequency midi
    , start = toFloat index * 0.18
    , duration = duration
    , volume =
        if index == 0 then
            0.043

        else
            0.024
    , pan = toFloat (index - 2) * 0.28
    }


accents : Float -> Generator Int -> Generator (List Note)
accents variation pitch =
    Random.float 0 1
        |> Random.andThen
            (\chance ->
                if chance < 0.9 * variation then
                    Random.map2 (\first second -> [ first, delay 3.2 second ]) (accent pitch) (accent pitch)

                else
                    Random.map List.singleton (accent pitch)
            )


accent : Generator Int -> Generator Note
accent pitch =
    Random.map4
        (\midi start duration pan ->
            { voice = Accent
            , frequency = frequency (midi + 12)
            , start = start
            , duration = duration
            , volume = 0.017
            , pan = pan
            }
        )
        pitch
        (Random.float 2 4)
        (Random.float 3 5)
        (Random.float -0.55 0.55)
