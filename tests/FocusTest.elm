module FocusTest exposing (tests)

import Expect
import Json.Encode as Encode
import Pages.Focus as Focus exposing (Control(..), Msg(..), Playback(..), Sound(..))
import Test exposing (Test, describe, test)


step : Msg -> Focus.Model -> Focus.Model
step msg =
    Focus.update msg >> Tuple.first


event : String -> String -> Msg
event domain action =
    Received (Encode.object [ ( "domain", Encode.string domain ), ( "action", Encode.string action ) ])


tests : Test
tests =
    describe "Focus audio"
        [ test "volume stays in range and ignores invalid input" <|
            \_ ->
                let
                    initial =
                        Tuple.first Focus.init
                in
                List.map (\raw -> (step (Change Volume raw) initial).volume) [ "-1", "103", "invalid" ]
                    |> Expect.equal [ 0, 100, 80 ]
        , test "noise and variation are percentages and pitch is limited to one octave either way" <|
            \_ ->
                let
                    low =
                        Tuple.first Focus.init |> step (Change Noise "-1") |> step (Change Variation "101") |> step (Change Pitch "-30")

                    high =
                        low |> step (Change Pitch "30") |> step (Change Pitch "invalid")
                in
                Expect.equal [ 0, 100, -12, 12 ] [ low.noise, low.variation, low.pitch, high.pitch ]
        , test "choosing waves before or during playback keeps the other settings" <|
            \_ ->
                let
                    initial =
                        Tuple.first Focus.init |> step (Change Noise "0") |> step (Change Pitch "-3")

                    playing =
                        initial |> step (Choose Waves) |> step Toggle |> step (event "focus" "started")
                in
                Expect.equal ( Waves, { initial | playback = Playing } ) ( playing.sound, step (Choose Chords) playing )
        , test "repeated clicks and unrelated or late events cannot restart playback" <|
            \_ ->
                let
                    starting =
                        Tuple.first Focus.init |> step Toggle |> step Toggle |> step (event "screen" "started")

                    stopping =
                        starting |> step (event "focus" "started") |> step Toggle |> step (event "focus" "started")
                in
                Expect.equal ( Starting, Stopping ) ( starting.playback, stopping.playback )
        ]
