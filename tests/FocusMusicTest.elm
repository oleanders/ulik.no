module FocusMusicTest exposing (tests)

import Expect
import Focus.Chords as Chords
import Focus.Note as Note
import Focus.Sound as Sound
import Random
import Test exposing (Test, describe, test)


start : Chords.Cursor
start =
    Chords.begin (Random.initialSeed 42)


harmony : Float -> Chords.Cursor -> List Float
harmony variation cursor =
    (Chords.plan variation cursor).live.notes
        |> List.filter (\note -> note.voice == Note.Harmony)
        |> List.map .frequency


audibleTracks : Sound.Sound -> ( Bool, Bool, Bool )
audibleTracks sound =
    let
        mix =
            Sound.mix { sound = sound, volume = 80, noise = 25, pitch = 0, variation = 50 }
    in
    ( mix.notes > 0, mix.tones > 0, mix.stereoNoise > 0 )


tests : Test
tests =
    describe "Focus composition"
        [ test "the octave below concert A is 220 Hz" <|
            \_ ->
                Note.frequency 57 |> Expect.within (Expect.Absolute 0.001) 220
        , test "zero variation repeats the harmony and full variation changes it" <|
            \_ ->
                let
                    repeats variation =
                        harmony variation start == harmony variation (Chords.advance variation start)
                in
                Expect.equal ( True, False ) ( repeats 0, repeats 1 )
        , test "the background loop has the next live chord ready a quarter cycle later" <|
            \_ ->
                let
                    first =
                        Chords.plan 0.5 start

                    second =
                        Chords.plan 0.5 (Chords.advance 0.5 start)
                in
                first.loop.notes
                    |> List.drop (List.length first.live.notes)
                    |> List.take (List.length second.live.notes)
                    |> Expect.equal (List.map (Note.delay (first.loop.interval / 4)) second.live.notes)
        , test "switching to waves mutes the chords and enables both tones and surf" <|
            \_ ->
                List.map audibleTracks [ Sound.Chords, Sound.Waves ]
                    |> Expect.equal [ ( True, False, False ), ( False, True, True ) ]
        ]
